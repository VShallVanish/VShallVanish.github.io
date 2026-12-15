# VShallVanish.github.io

Personal site for Vansh Mattraa: selected work, working notes, and short notes.
Static HTML and CSS only. No build step, no JavaScript dependencies, no trackers.

## Structure

| Path | What it is |
|---|---|
| `index.html` | Home: lede, selected work, latest notes, about |
| `projects/` | Project index and per-project pages (`phys-sim.html`) |
| `research/` | Research notes index and the probabilistic physics engines note |
| `writing/` | Short dated working notes |
| `assets/` | Shared stylesheet and icons |
| `404.html` | Not-found page |

## Preview locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000/
```

## Deployment

GitHub Pages serves the repository root from the `main` branch. Work that is not
ready to publish goes on a branch until reviewed.
