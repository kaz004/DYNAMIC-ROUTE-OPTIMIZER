import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { useMediaQuery } from "react-responsive";
import PropTypes from "prop-types";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase";
import Login from "./Login";

const MapComponent = ({ routeData, index, travelMode }) => {
  const mapRef = useRef(null);
  const directionsRendererRef = useRef(null);
  const markersRef = useRef([]);

  useEffect(() => {
    if (!window.google || !routeData) return;

    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];

    const map = new window.google.maps.Map(mapRef.current, {
      center: { lat: 28.6139, lng: 77.209 },
      zoom: 7,
      mapTypeControl: true,
      streetViewControl: true,
      fullscreenControl: true,
      zoomControl: true,
      scaleControl: true,
      rotateControl: true,
      gestureHandling: "greedy",
      clickableIcons: true,
      mapTypeId: window.google.maps.MapTypeId.ROADMAP,
    });

    const directionsService = new window.google.maps.DirectionsService();
    const directionsRenderer = new window.google.maps.DirectionsRenderer({
      map,
      suppressMarkers: true, 
      polylineOptions: {
        strokeColor: index === null ? "#FF0000" : "#0000FF",
        strokeWeight: 5,
        strokeOpacity: 0.9,
      },
      preserveViewport: false,
      draggable: true, 
      panel: null,
    });
    directionsRendererRef.current = directionsRenderer;

    const steps = routeData.steps || [];
    const maxWaypoints = 23;
    const waypoints = steps.length > 2
      ? steps.slice(1, Math.min(steps.length - 1, maxWaypoints + 1)).map(step => ({
          location: {
            lat: step.end_location.lat,
            lng: step.end_location.lng,
          },
          stopover: true,
        }))
      : [];

    directionsService.route(
      {
        origin: {
          lat: steps[0]?.start_location.lat,
          lng: steps[0]?.start_location.lng,
        },
        destination: {
          lat: steps[steps.length - 1]?.end_location.lat,
          lng: steps[steps.length - 1]?.end_location.lng,
        },
        waypoints,
        travelMode: travelMode || window.google.maps.TravelMode.DRIVING,
        provideRouteAlternatives: true,
        optimizeWaypoints: true,
        avoidTolls: false,
        avoidFerries: false,
        avoidHighways: false,
        region: "IN",
        unitSystem: window.google.maps.UnitSystem.METRIC,
      },
      (result, status) => {
        if (status === "OK") {
          directionsRenderer.setDirections(result);

          const routeLegs = result.routes[0].legs;
          const startMarker = new window.google.maps.Marker({
            position: routeLegs[0].start_location,
            map,
            label: {
              text: "A",
              color: "#fff",
              fontWeight: "bold"
            },
            title: "Start",
            icon: {
              path: window.google.maps.SymbolPath.BACKWARD_CLOSED_ARROW,
              scale: 6,
              fillColor: "#4285F4",
              fillOpacity: 1,
              strokeWeight: 2,
              strokeColor: "#fff"
            }
          });
          markersRef.current.push(startMarker);

          for (let i = 0; i < routeLegs.length - 1; i++) {
            const marker = new window.google.maps.Marker({
              position: routeLegs[i].end_location,
              map,
              label: {
                text: String.fromCharCode(66 + i), // B, C, D...
                color: "#fff",
                fontWeight: "bold"
              },
              title: `Waypoint ${i + 1}`,
              icon: {
                path: window.google.maps.SymbolPath.CIRCLE,
                scale: 7,
                fillColor: "#34A853",
                fillOpacity: 1,
                strokeWeight: 2,
                strokeColor: "#fff"
              }
            });
            markersRef.current.push(marker);
          }

          const endMarker = new window.google.maps.Marker({
            position: routeLegs[routeLegs.length - 1].end_location,
            map,
            label: {
              text: String.fromCharCode(66 + routeLegs.length - 1), // Next letter after waypoints
              color: "#fff",
              fontWeight: "bold"
            },
            title: "End",
            icon: {
              path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
              scale: 6,
              fillColor: "#EA4335",
              fillOpacity: 1,
              strokeWeight: 2,
              strokeColor: "#fff"
            }
          });
          markersRef.current.push(endMarker);

          markersRef.current.forEach((marker) => {
            const infoWindow = new window.google.maps.InfoWindow({
              content: `<b>${marker.getTitle()}</b>`,
            });
            marker.addListener("click", () => {
              infoWindow.open(map, marker);
            });
          });

          const trafficLayer = new window.google.maps.TrafficLayer();
          trafficLayer.setMap(map);

          const transitLayer = new window.google.maps.TransitLayer();
          transitLayer.setMap(map);

          if (travelMode === "BICYCLING") {
            const bikeLayer = new window.google.maps.BicyclingLayer();
            bikeLayer.setMap(map);
          }
        }
      }
    );

    return () => {
      if (directionsRendererRef.current) {
        directionsRendererRef.current.setMap(null);
      }
      markersRef.current.forEach(marker => marker.setMap(null));
      markersRef.current = [];
    };
  }, [routeData, index, travelMode]);

  return (
    <div
      ref={mapRef}
      style={{ height: "100%", width: "100%" }}
      className=""
    />
  );
};

MapComponent.propTypes = {
  routeData: PropTypes.shape({
    distance: PropTypes.number.isRequired,
    duration: PropTypes.number.isRequired,
    polyline: PropTypes.string.isRequired,
    steps: PropTypes.array,
  }).isRequired,
  index: PropTypes.number,
  travelMode: PropTypes.string,
};

const RouteInfo = ({ routeData, emissions, weather, airQuality, start, end, index, packageWeight }) => (
  <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
    <h2 className="text-lg font-semibold text-stone-900 mb-2">
      {index === null ? "Best route" : `Other route ${index + 1}`} from {start} to {end}
    </h2>
    <div className="space-y-1 text-sm text-stone-600">
      <p><span className="text-stone-500">Distance:</span> {(routeData.distance / 1000).toFixed(1)} km</p>
      <p><span className="text-stone-500">Duration:</span> {Math.round(routeData.duration / 60)} min</p>
      <p><span className="text-stone-500">Emissions:</span> {Math.round(emissions)} g CO₂</p>
      <p>
        <span className="text-stone-500">Weather:</span> {weather.temperature.toFixed(1)}°C, Wind: {weather.wind_speed.toFixed(1)} m/s,
        Humidity: {weather.humidity}%
      </p>
      <p><span className="text-stone-500">Air quality index:</span> {airQuality}</p>
      <p><span className="text-stone-500">Package weight:</span> {packageWeight} kg</p>
    </div>
  </div>
);

RouteInfo.propTypes = {
  routeData: PropTypes.shape({
    distance: PropTypes.number.isRequired,
    duration: PropTypes.number.isRequired,
    polyline: PropTypes.string.isRequired,
  }).isRequired,
  emissions: PropTypes.number.isRequired,
  weather: PropTypes.shape({
    temperature: PropTypes.number.isRequired,
    humidity: PropTypes.number.isRequired,
    wind_speed: PropTypes.number.isRequired,
  }).isRequired,
  airQuality: PropTypes.number.isRequired,
  start: PropTypes.string.isRequired,
  end: PropTypes.string.isRequired,
  index: PropTypes.number,
  packageWeight: PropTypes.number.isRequired,
};

const App = () => {
  const [start, setStart] = useState("");
  const [ends, setEnds] = useState([""]);
  const [vehicleType, setVehicleType] = useState("car");
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showBestRoute, setShowBestRoute] = useState(true);
  const [packageWeight, setPackageWeight] = useState(0);
  const [user, setUser] = useState(null);
  const [travelMode, setTravelMode] = useState("DRIVING");

  const startInputRef = useRef(null);
  const endInputRefs = useRef([]);

  const isMobile = useMediaQuery({ maxWidth: 767 });

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    let mode = "DRIVING";
    if (vehicleType === "bike") mode = "BICYCLING";
    else if (vehicleType === "public-transport") mode = "TRANSIT";
    else if (vehicleType === "flying") mode = "DRIVING";
    else if (vehicleType === "car" || vehicleType === "van" || vehicleType === "truck") mode = "DRIVING";
    setTravelMode(mode);
  }, [vehicleType]);

  useEffect(() => {
    if (!window.google || !window.google.maps || !window.google.maps.places) return;

    if (startInputRef.current) {
      const autocompleteStart = new window.google.maps.places.Autocomplete(startInputRef.current, {
        types: ["geocode"],
        componentRestrictions: { country: "in" },
      });
      autocompleteStart.addListener("place_changed", () => {
        const place = autocompleteStart.getPlace();
        if (place.formatted_address) setStart(place.formatted_address);
        else if (place.name) setStart(place.name);
      });
    }

    endInputRefs.current.forEach((ref, idx) => {
      if (ref) {
        const autocompleteEnd = new window.google.maps.places.Autocomplete(ref, {
          types: ["geocode"],
          componentRestrictions: { country: "in" },
        });
        autocompleteEnd.addListener("place_changed", () => {
          const place = autocompleteEnd.getPlace();
          setEnds((prev) => {
            const updated = [...prev];
            updated[idx] = place.formatted_address || place.name || "";
            return updated;
          });
        });
      }
    });
  }, [user, ends.length]);

  const handleAddEnd = () => {
    setEnds([...ends, ""]);
  };

  const handleRemoveEnd = (idx) => {
    setEnds(ends.filter((_, i) => i !== idx));
    endInputRefs.current.splice(idx, 1);
  };

  const handleEndChange = (idx, value) => {
    setEnds((prev) => {
      const updated = [...prev];
      updated[idx] = value;
      return updated;
    });
  };

  const handleOptimizeRoute = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.post(
        "http://localhost:5000/optimize_route",
        { start, end: ends, vehicle_type: vehicleType, package_weight: packageWeight },
        { headers: { "Content-Type": "application/json", Accept: "application/json" } }
      );
      setRoute(response.data);
    } catch (err) {
      setError(err.response?.data?.error || err.message || "An error occurred while optimizing the route.");
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return <Login onLogin={setUser} />;
  }

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="flex h-16 items-center justify-between border-b border-stone-200 bg-white px-5">
        <h1 className="text-lg font-semibold">Dynamic Route Optimizer</h1>
        <button
          onClick={() => signOut(auth)}
          className="h-11 rounded-lg px-4 font-medium text-stone-700 transition-colors hover:bg-stone-100"
        >
          Sign out
        </button>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Panel (Inputs and Route Info) */}
        <div
          className={`flex-shrink-0 overflow-y-auto border-r border-stone-200 bg-white ${isMobile ? "w-full" : "w-[400px]"}`}
        >
          <div className="p-5">
            <h2 className="mb-5 text-xl font-semibold">Plan a route</h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm text-stone-600">From</label>
                <input
                  type="text"
                  ref={startInputRef}
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  placeholder="Start address"
                  className="w-full h-11 rounded-lg border border-stone-400 bg-white px-3 text-base focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
                  autoComplete="off"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm text-stone-600">To</label>
                {ends.map((end, idx) => (
                  <div key={idx} className="flex items-center gap-2 mb-2">
                    <input
                      type="text"
                      ref={el => endInputRefs.current[idx] = el}
                      value={end}
                      onChange={e => handleEndChange(idx, e.target.value)}
                      placeholder={`Stop ${idx + 1}`}
                      className="flex-1 h-11 rounded-lg border border-stone-400 bg-white px-3 text-base focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
                      autoComplete="off"
                    />
                    {ends.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveEnd(idx)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-stone-600 transition-colors hover:bg-stone-100"
                        aria-label={`Remove stop ${idx + 1}`}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={handleAddEnd}
                  className="h-11 rounded-lg px-3 font-medium text-blue-800 transition-colors hover:bg-blue-50"
                >
                  Add a stop
                </button>
              </div>
              <div>
                <label className="mb-1.5 block text-sm text-stone-600">Vehicle</label>
                <select
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value)}
                  className="w-full h-11 rounded-lg border border-stone-400 bg-white px-3 text-base focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
                >
                  <option value="car">Car</option>
                  <option value="flying">Flying</option>
                  <option value="public-transport">Public transport</option>
                  <option value="truck">Truck</option>
                  <option value="van">Van</option>
                  <option value="bike">Bike</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm text-stone-600">Package weight (kg)</label>
                <input
                  type="number"
                  min="0"
                  value={packageWeight}
                  onChange={(e) => setPackageWeight(Number(e.target.value))}
                  placeholder="Enter package weight"
                  className="w-full h-11 rounded-lg border border-stone-400 bg-white px-3 text-base focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
                />
              </div>
              <button
                onClick={handleOptimizeRoute}
                disabled={loading}
                className="h-12 w-full rounded-lg bg-blue-700 font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                    </svg>
                    Comparing routes
                  </span>
                ) : (
                  "Find the best route"
                )}
              </button>
            </div>

            {/* Error Display */}
            {error && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <p>{error}</p>
              </div>
            )}

            {/* Route Info */}
            {route && (
              <div className="mt-5 space-y-3">
                {showBestRoute ? (
                  <RouteInfo
                    routeData={route.route.best_route}
                    emissions={route.emissions}
                    weather={route.weather}
                    airQuality={route.air_quality}
                    start={start}
                    end={Array.isArray(ends) ? ends.join(", ") : ends}
                    index={null}
                    packageWeight={packageWeight}
                  />
                ) : (
                  Array.isArray(route.route.other_routes) && route.route.other_routes.length > 0 ? (
                    route.route.other_routes.map((otherRoute, index) => (
                      <RouteInfo
                        key={index}
                        routeData={otherRoute.route || otherRoute}
                        emissions={
                          otherRoute.emissions !== undefined
                            ? otherRoute.emissions
                            : (route.alternative_routes && route.alternative_routes[index]?.emissions) || 0
                        }
                        weather={route.weather}
                        airQuality={route.air_quality}
                        start={start}
                        end={Array.isArray(ends) ? ends.join(", ") : ends}
                        index={index}
                        packageWeight={packageWeight}
                      />
                    ))
                  ) : (
                    <div className="text-xs text-stone-600 text-center py-2">No other routes found</div>
                  )
                )}
                <button
                  onClick={() => setShowBestRoute(!showBestRoute)}
                  className="h-11 w-full rounded-lg border border-stone-300 font-medium transition-colors hover:bg-stone-100"
                >
                  {showBestRoute ? "Show other routes" : "Show the best route"}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right  (Map) */}
        <div className={`flex-1 ${isMobile ? "hidden" : "block"}`}>
          {route ? (
            showBestRoute ? (
              <MapComponent routeData={route.route.best_route} index={null} travelMode={travelMode} />
            ) : (
              route.route.other_routes.map((otherRoute, index) => (
                <MapComponent key={index} routeData={otherRoute.route} index={index} travelMode={travelMode} />
              ))
            )
          ) : (
            <div className="flex h-full items-center justify-center bg-stone-100">
              <p className="text-lg text-stone-600">Your route will appear here</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;