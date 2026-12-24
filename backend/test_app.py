import os
import unittest
from unittest.mock import patch

for key in ("GOOGLE_MAPS_API_KEY", "OPENWEATHERMAP_API_KEY", "AQICN_API_KEY", "RAPIDAPI_KEY"):
    os.environ[key] = "test"

import app as server


def route(distance, duration):
    return {"distance": distance, "duration": duration, "polyline": "", "steps": []}


class RoutesTest(unittest.TestCase):
    def test_picks_the_fastest_route_and_keeps_the_rest(self):
        result = server.route_optimizer.compare_routes([route(9000, 900), route(8000, 600), route(8000, 600)])
        self.assertEqual(result["best_route"]["duration"], 600)
        self.assertEqual(len(result["other_routes"]), 2)

    def test_emissions_grow_with_weight(self):
        emissions = server.route_optimizer.calculate_other_vehicle_emissions
        self.assertEqual(emissions(route(10_000, 1), "van", 0), 2000)
        self.assertEqual(emissions(route(10_000, 1), "van", 100), 4000)
        self.assertEqual(emissions(route(10_000, 1), "bike", 5), 0)


class RequestTest(unittest.TestCase):
    good = {"start": "Delhi", "end": "Agra", "vehicle_type": "van", "package_weight": 0}

    def post(self, body):
        with patch.object(server.route_optimizer, "get_route", return_value={"ok": True}):
            return server.app.test_client().post("/optimize_route", json=body).status_code

    def test_validates_the_request(self):
        self.assertEqual(self.post(self.good), 200)
        self.assertEqual(self.post({**self.good, "package_weight": "heavy"}), 400)
        self.assertEqual(self.post({"start": "Delhi"}), 400)
        self.assertEqual(self.post([]), 400)


if __name__ == "__main__":
    unittest.main()
