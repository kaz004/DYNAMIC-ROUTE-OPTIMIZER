# Dynamic Route Optimizer

Compares the driving routes between two places by time, distance and CO2, and shows the weather and air quality at the start.

## Demo

https://github.com/user-attachments/assets/cbe7a5cd-bd40-44aa-8530-90134d60d698

## How it works

1. You sign in with Google, then enter a start, a destination, a vehicle and a package weight.
2. The backend asks Google Maps for the possible routes.
3. It scores each one as `seconds + metres / 100` and picks the lowest, so time counts most and distance breaks close calls.
4. It estimates the emissions of every route and adds the weather and air quality.
5. The best route and the alternatives are drawn on the map.

```mermaid
graph LR
    A[React app] --> B[Flask API]
    B --> C[Google Maps: routes]
    B --> D[OpenWeatherMap: weather]
    B --> E[AQICN: air quality]
    B --> F[RapidAPI: emissions]
```

### Emissions

Cars, flights and public transport use a carbon API. Trucks, vans and bikes, and any failed API call, use a fixed rate per kilometre that rises 1% for each kilogram carried:

| Vehicle | g CO2 per km |
| --- | --- |
| Truck | 300 |
| Flying | 250 |
| Van | 200 |
| Car | 120 |
| Public transport | 50 |
| Bike | 0 |

## Set up

You need Python 3, Node.js, a Firebase project with Google sign-in, and keys for Google Maps, OpenWeatherMap, AQICN and RapidAPI.

**Backend**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate    # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env         # add the four API keys
python app.py
```

The server will not start without its keys.

**Frontend**, in a second terminal

```bash
cd frontend
npm install
cp .env.example .env.local   # add the Firebase and Google Maps keys
npm run dev
```

## Tests

The tests use fake API responses, so they need no keys:

```bash
cd backend
python -m unittest
```

## Limits

- Emissions are estimates, not measurements.
- Emissions do not affect which route is picked. They are shown so you can compare.
- Weather and air quality are for the starting point only.

## Built with

React, Vite, Tailwind CSS, Firebase, Flask and the Google Maps API

## Licence

[MIT](LICENSE)
