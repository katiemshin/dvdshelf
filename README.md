# The DVD Shelf

Everything I've watched on Letterboxd, as a shelf of DVD keep cases. Posters and metadata come from TMDB.

**See it live: https://katiemshin.github.io/dvdshelf/**

The live site rebuilds from `main` on every push (`.github/workflows/deploy.yml`). Logging films only works locally, under `yarn dev`.

## Run it

```sh
yarn install
yarn dev        # http://localhost:3000
yarn typecheck
yarn build
```

You need Node 22.18 or newer (the data script runs TypeScript directly).

## Log a film

Run `yarn dev` and open **Log a film** (http://localhost:3000/log).

- Search TMDB, or type a title and year in by hand.
- Rate it from half a star to 5 stars, pick the date, mark it as a rewatch, and add a note if you like.

If the film is already on the shelf, the log counts as another watch: the case gets a new diary date and your latest rating. Anything new gets a case of its own.

Logs are saved to `src/data/logs.json`. Commit and push that file to put them on the live site.

Logging only works under `yarn dev`, because the dev server holds the TMDB key and writes the file. The built site shows your logs but has no log form. TMDB search needs `TMDB_API_KEY` in `.env`. Without it you can still log a film by typing it in, and it gets a plain sleeve.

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
