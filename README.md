# The DVD Shelf

Everything I've watched on Letterboxd, as a shelf of DVD keep cases. Posters and metadata come from TMDB.

## Run it

```sh
yarn install
yarn dev        # http://localhost:3000
yarn typecheck
yarn build
```

You need Node 22.18 or newer (the data script runs TypeScript directly).

## Rebuild the data

`src/data/movies.ts` is generated. To refresh it from a new Letterboxd export:

1. Put `watched.csv`, `ratings.csv`, `diary.csv` and `profile.csv` in `letterboxd/` (git-ignored).
2. Copy `.env.example` to `.env` and set `TMDB_API_KEY`. A v3 key or a v4 read token both work.
3. Run `yarn data`. To read the export from somewhere else, pass the folder: `yarn data path/to/export`.

The script caches TMDB responses and posters in `scripts/.cache/`, so re-runs are quick. Add `--refresh` to refetch.

It prints the titles it couldn't match, the ones it wasn't sure about, and any missing posters. It never guesses: an unsure title stays on the shelf with a plain sleeve until you pin it.

### Pinning a match

`scripts/tmdb-pins.json` maps `"Title (Year)"` to a TMDB id, and can also fix a genre:

```json
"Stranger Things 5: The Finale (2025)": { "tmdb": "tv:66732", "genre": "Sci-Fi & Fantasy" }
```

Every title on the shelf today is pinned, so rebuilding keeps the matches and genres as they are. Only new titles are searched.
