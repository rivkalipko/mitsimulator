# MIT Simulator

Explore a playable 3D model of the MIT campus on foot, by bike, or from the air. The simulator is an unofficial fan project.

[Play MIT Simulator](https://rivka.me/mitsimulator/)

## Visit the Building 46 atrium

Open the map with **M**, search for **Atrium**, then choose **Walk there instantly**. At the Vassar Street entrance, press **E** or tap **Action**. The stairs on your left and the elevator across the hall lead to the fourth-floor gallery. Return to the third floor and use the doors marked **Vassar Street** to leave.

The atrium is a playable approximation based on [MIT's building photographs](https://bcs.mit.edu/about-bcs/building-46), the [project description](https://capitalprojects.mit.edu/projects/bcs-complex-building-46) and the [McGovern Institute's directions](https://mcgovern.mit.edu/contact-us/). The game skips the first two floors. The layout and room access are simplified for play.

## Fly around campus

While standing outdoors between activities, press **C** or choose **Settings → Fly camera**. Your character stays where you left them.

- Move with **WASD** or the arrow keys. Click and move the mouse to look around.
- Hold **Space** to rise, **Q** to descend, and **Shift** to fly faster.
- Fly without a mouse: hold **I/J/K/L** to look up/left/down/right and press **X** to level your view.
- Press **H** to hide the flight controls for screenshots. Press **C** to return to your character.
- On a phone, drag the left side to move and the right side to look. Use **Up**, **Down**, and **Fast** to change altitude and speed. Tap **Exit flight** to return.

## Run locally

From the repository root, run `python3 -m http.server 8000` and open [localhost:8000](http://localhost:8000/). The app needs a browser with WebGL and an internet connection for its pinned rendering libraries and fonts. If its version-pinned JavaScript library downloads fail, the app makes one fresh-page retry using the same package versions from UNPKG instead of jsDelivr; it does not change graphics preferences. GitHub Pages serves the files directly from `main`. Before committing any changes to local JavaScript modules, run `node scripts/version-local-modules.mjs` and commit the updated `index.html` release manifest. It assigns one content-derived version to the whole local module graph; the static smoke tests reject stale manifests.

## Map data

The OpenStreetMap-derived database in [`campus.json`](campus.json) is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

Additional survey data comes from the [City of Cambridge GIS](https://www.cambridgema.gov/gis/gisdata). [Cambridge Open Data license](https://opendatacommons.org/licenses/pddl/1-0/).

The placement of the athletic fields and other campus details also uses [MassGIS spring 2025 aerial imagery](https://tiles.arcgis.com/tiles/hGdibHYSPO59RG1h/arcgis/rest/services/Massachusetts_Aerial_Imagery_2025/MapServer) as a visual reference.

## Running animation

The stride and arm motion use measurements from running trials 09_01 and 102_10 in Bruce Hahne’s BVH conversion of the [Carnegie Mellon Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/). NSF grant EIA-0196217 funded the database.
