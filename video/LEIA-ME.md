# Vídeo de apresentação

`controle-de-gastos.mp4`: 26 s, 1920×1080, 60 quadros por segundo, com música e efeitos. `capa.jpg` serve de miniatura.

`controle-de-gastos-stories.mp4`: a mesma apresentação em 1080×1920, para stories, reels e status. Miniatura: `capa-stories.jpg`.

As telas são a interface real do app, com os dados de exemplo.

## Créditos

- Música: "Last Energy For The Day", de Loyalty Freak Music (álbum ROLLER DISCO DANCE DANCE), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), [Free Music Archive](https://freemusicarchive.org/music/Loyalty_Freak_Music/ROLLER_DISCO_DANCE_DANCE/Loyalty_Freak_Music_-_ROLLER_DISCO_DANCE_DANCE_-_08_Last_Energy_For_The_Day/). Editada: trecho inicial emendado ao final, com filtros.
- Efeitos sonoros: sintetizados em `fonte/som.py`.
- Direção de movimento guiada pela skill [Cinetic](https://github.com/Leonxlnx/cinetic) (MIT).

## Editar

Os textos ficam em `LINES`, em `fonte/src/film.js` (tempo em batidas). A chamada final fica em `fonte/src/film.html`. Para ver tocando sem som, abra `fonte/src/film.html#play` no Chrome.

Para gerar de novo, dentro de `fonte`:

```sh
npm i playwright-core
pip install numpy scipy opencv-python-headless imageio-ffmpeg
mkdir -p work/q
python som.py
for i in 0 1 2 3 4 5; do node render.mjs work/q $i 6 & done; wait
python montar.py work/q work/video.mp4
```

Para a versão vertical (`fonte/src/stories.*`), use outra pasta de quadros e ponha `STORIES=1` antes de `node render.mjs` e de `python montar.py`.
