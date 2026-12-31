# The launch film

30 seconds, 1080p60, silent. [Bloodshot](https://github.com/anomalyco/bloodshot) renders it from `tungsten.blood` and from pictures of the demo panel. It is not part of this repository.

| File | What it is |
| --- | --- |
| `tungsten.blood` | The film |
| `shots.cjs` | Runs the panel on a fresh database, takes the pictures and traces the logo |
| `answer.patch` | Gives the panel a fixed answer in place of an AI provider, for the pictures only |

The list filtered by a sentence needs an AI provider. The patch replaces that one request, so the pictures need no key and come out the same each time. The panel still reads the answer and sets the filters itself. Gemini gave the same filters for this sentence in three tries out of three.

## Render it

This needs macOS on Apple Silicon, Chrome, Node with Playwright, and ffmpeg for the GIF. Bloodshot 0.1.0 brings its own Blood 0.0.23.

Take the pictures, from the root of this repository:

```sh
git apply film/answer.patch
make build
git apply -R film/answer.patch
node film/shots.cjs .build/tungsten .build/film
```

Render, with Bloodshot cloned and set up in `$BLOODSHOT` by `./scripts/bloodshot setup --no-oidn`:

```sh
mkdir -p $BLOODSHOT/target/tungsten-shots
cp .build/film/* $BLOODSHOT/target/tungsten-shots/
cp film/tungsten.blood $BLOODSHOT/src/examples/flagship/
cd $BLOODSHOT
./scripts/bloodshot verify tungsten
./scripts/bloodshot render tungsten tungsten.mp4
./scripts/bloodshot qa --video tungsten.mp4
```

Make the GIF:

```sh
ffmpeg -i tungsten.mp4 -vf "fps=8,scale=640:-2:flags=lanczos,hqdn3d=3:3:12:12,split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" film.gif
```

`shots.cjs` prints where the buttons and letters are. If the panel's layout changes, update those numbers in `tungsten.blood`.
