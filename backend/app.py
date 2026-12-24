from flask import Flask, request, jsonify
from flask_cors import CORS
import requests
import logging
import json
import traceback
import os
import http.client

from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
CORS(app)

DEBUG = os.getenv("FLASK_DEBUG", "0") == "1"
logging.basicConfig(level=logging.DEBUG if DEBUG else logging.INFO)

REQUIRED_KEYS = ("GOOGLE_MAPS_API_KEY", "OPENWEATHERMAP_API_KEY", "AQICN_API_KEY", "RAPIDAPI_KEY")
missing_keys = [key for key in REQUIRED_KEYS if not os.getenv(key)]
if missing_keys:
    raise SystemExit(
        "Missing API keys: " + ", ".join(missing_keys) +
        ". Copy backend/.env.example to backend/.env and fill them in."
    )

class RouteOptimizer:
    def __init__(self):
        self.google_maps_api_key = os.getenv("GOOGLE_MAPS_API_KEY")
        self.aqicn_api_key = os.getenv("AQICN_API_KEY")
        self.openweathermap_api_key = os.getenv("OPENWEATHERMAP_API_KEY")
        self.rapidapi_key = os.getenv("RAPIDAPI_KEY")

    def get_routes(self, start, end):
        url = "https://maps.googleapis.com/maps/api/directions/json"
        params = {
            "origin": start,
            "destination": end,
            "alternatives": "true",
            "key": self.google_maps_api_key,
        }
        response = requests.get(url, params=params)
        data = response.json()
        app.logger.debug(f"Google Maps API response: {data}")

        if "routes" not in data or data["status"] != "OK":
            raise ValueError("No routes found in Google Maps API response")

        return [self.parse_route(route) for route in data["routes"]]

    def parse_route(self, route):
        return {
            "distance": route["legs"][0]["distance"]["value"],
            "duration": route["legs"][0]["duration"]["value"],
            "polyline": route["overview_polyline"]["points"],
            "steps": route["legs"][0]["steps"],
        }

    def compare_routes(self, routes):
        def heuristic(route):
            return route["duration"] + route["distance"] / 100

        scored_routes = [(route, heuristic(route)) for route in routes]
        best_index = min(range(len(scored_routes)), key=lambda i: scored_routes[i][1])
        best_route, best_score = scored_routes[best_index]

        other_routes = [
            {"route": route, "reason": f"Score: {score:.2f} (Best: {best_score:.2f})"}
            for i, (route, score) in enumerate(scored_routes)
            if i != best_index
        ]

        return {"best_route": best_route, "other_routes": other_routes}

    def get_route(self, start, end, vehicle_type, package_weight):
        routes = self.get_routes(start, end)
        compared_routes = self.compare_routes(routes)
        best_route = compared_routes["best_route"]

        start_coords = self.get_coordinates(start)
        end_coords = self.get_coordinates(end)

        weather_data = self.get_weather_data(start_coords)
        air_quality = self.get_air_quality(start_coords)
        best_route_emissions = self.calculate_emissions(start, end, best_route, vehicle_type, package_weight)
        alternative_routes = []
        for alt_route_data in compared_routes["other_routes"]:
            alt_route = alt_route_data["route"]
            alt_emissions = self.calculate_emissions(start, end, alt_route, vehicle_type, package_weight)
            alternative_routes.append({"route": alt_route, "emissions": alt_emissions})

        return {
            "route": compared_routes,
            "emissions": best_route_emissions,
            "alternative_routes": alternative_routes,
            "weather": weather_data,
            "air_quality": air_quality,
        }

    def get_coordinates(self, place):
        url = "https://maps.googleapis.com/maps/api/geocode/json"
        params = {"address": place, "key": self.google_maps_api_key}
        response = requests.get(url, params=params)
        data = response.json()
        if data["results"]:
            location = data["results"][0]["geometry"]["location"]
            return location["lat"], location["lng"]
        raise ValueError(f"Could not geocode place: {place}")

    def get_weather_data(self, location):
        url = "https://api.openweathermap.org/data/2.5/weather"
        params = {
            "lat": location[0],
            "lon": location[1],
            "appid": self.openweathermap_api_key,
            "units": "metric",
        }
        response = requests.get(url, params=params)
        data = response.json()
        if "main" not in data:
            raise ValueError(f"Weather service error: {data.get('message', 'unknown')}")
        return {
            "temperature": data["main"]["temp"],
            "humidity": data["main"]["humidity"],
            "wind_speed": data["wind"]["speed"],
            "precipitation": data.get("rain", {}).get("1h", 0),
        }

    def get_air_quality(self, location):
        url = f"https://api.waqi.info/feed/geo:{location[0]};{location[1]}/"
        params = {"token": self.aqicn_api_key}
        response = requests.get(url, params=params)
        data = response.json()
        if data.get("status") != "ok":
            raise ValueError(f"Air-quality service error: {data.get('data', 'unknown')}")
        return data["data"]["aqi"]

    def calculate_emissions(self, start, end, route, vehicle_type, package_weight):
        if vehicle_type in ["car", "flying", "public-transport"]:
            api_emissions = self.calculate_api_emissions(start, end, vehicle_type)
            if api_emissions is not None:
                return api_emissions
            else:
                app.logger.warning(f"Falling back to original calculation method for {vehicle_type}")

        return self.calculate_other_vehicle_emissions(route, vehicle_type, package_weight)

    def calculate_api_emissions(self, start, end, vehicle_type):
        conn = http.client.HTTPSConnection("travel-co2-climate-carbon-emissions.p.rapidapi.com")

        payload = json.dumps({
            "from": start,
            "to": end,
            "ways": 1,
            "people": 1,
            "language": "en",
            "title": f"Carbon emissions from {start} to {end}",
            "transport_types": [vehicle_type],
        })

        headers = {
            "x-rapidapi-key": self.rapidapi_key,
            "x-rapidapi-host": "travel-co2-climate-carbon-emissions.p.rapidapi.com",
            "Content-Type": "application/json",
        }

        try:
            conn.request("POST", "/api/v1/simpletrips", payload, headers)
            res = conn.getresponse()
            data = res.read().decode("utf-8")
            json_data = json.loads(data)

            if "trips" in json_data and len(json_data["trips"]) > 0:
                return json_data["trips"][0]["co2e"]
            else:
                app.logger.warning(f"Unexpected API response format: {json_data}")
                return None
        except json.JSONDecodeError as e:
            app.logger.error(f"JSON decoding error: {str(e)}")
            return None
        except Exception as e:
            app.logger.error(f"Error in API call: {str(e)}")
            return None

    def calculate_other_vehicle_emissions(self, route, vehicle_type, package_weight):
        base_emission_rate = {
            "car": 120,
            "truck": 300,
            "van": 200,
            "bike": 0,
            "flying": 250,
            "public-transport": 50,
        }

        distance_km = route["distance"] / 1000
        base_emissions = base_emission_rate.get(vehicle_type, 150) * distance_km
        weight_factor = 1 + (package_weight * 0.01)
        total_emissions = base_emissions * weight_factor

        app.logger.debug(f"Vehicle type: {vehicle_type}")
        app.logger.debug(f"Distance: {distance_km} km")
        app.logger.debug(f"Base emissions: {base_emissions}g CO2")
        app.logger.debug(f"Weight factor: {weight_factor}")
        app.logger.debug(f"Total emissions: {total_emissions}g CO2")

        return total_emissions

route_optimizer = RouteOptimizer()

@app.route("/optimize_route", methods=["POST", "OPTIONS"])
def optimize_route():
    if request.method == "OPTIONS":
        return "", 204
    try:
        if not request.is_json:
            raise ValueError("Invalid JSON data")
        data = request.get_json()
        if not isinstance(data, dict):
            raise ValueError("No JSON data received")
        missing = [f for f in ("start", "end", "vehicle_type", "package_weight") if data.get(f) in (None, "")]
        if missing:
            raise ValueError(f"Missing fields: {', '.join(missing)}")
        start = data["start"]
        end = data["end"]
        vehicle_type = data["vehicle_type"]
        try:
            package_weight = float(data["package_weight"])
        except (TypeError, ValueError):
            raise ValueError("package_weight must be a number")

        result = route_optimizer.get_route(start, end, vehicle_type, package_weight)
        return jsonify(result)
    except ValueError as e:
        app.logger.error(f"ValueError in optimize_route: {str(e)}")
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        app.logger.error(f"Error in optimize_route: {str(e)}")
        app.logger.error(traceback.format_exc())
        return jsonify({"error": "An unexpected error occurred. Please try again later."}), 500

if __name__ == "__main__":
    app.run(debug=DEBUG, host="127.0.0.1", port=5000)