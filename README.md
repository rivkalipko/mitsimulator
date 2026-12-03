# MIT Simulator

Explore a playable 3D model of the MIT campus on foot or by bike. The simulator is an unofficial fan project.

[Play MIT Simulator](https://rivka.me/mitsimulator/)

## Run locally

From the repository root, run `python3 -m http.server 8000` and open [localhost:8000](http://localhost:8000/). The app needs a browser with WebGL and an internet connection for its pinned rendering libraries and fonts. GitHub Pages serves the files directly from `main`.

## Map data

The OpenStreetMap-derived database in [`campus.json`](campus.json) is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

Additional survey data comes from the [City of Cambridge GIS](https://www.cambridgema.gov/gis/gisdata). [Cambridge Open Data license](https://opendatacommons.org/licenses/pddl/1-0/).

## Running animation

The stride and arm motion use measurements from running trials 09_01 and 102_10 in Bruce Hahne’s BVH conversion of the [Carnegie Mellon Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/). NSF grant EIA-0196217 funded the database.
