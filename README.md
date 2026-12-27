[![RNA Translation 3D — open the interactive model](public/social-preview.jpg)](https://copyninja07-07.github.io/rna-translation-3d/)

# RNA Translation 3D

[**Open the 3D explorer ↗**](https://copyninja07-07.github.io/rna-translation-3d/)

There’s a whole little journey tucked inside the arrow between **DNA → RNA → protein**. Here you can follow one message out of the nucleus, turn the ribosome around, and watch a chain grow one amino acid at a time.

## A little detail worth pausing for

Press **3** to jump to initiation. Click the ribosome, set playback to **0.5×**, and keep an eye on *Active Codon*. Here’s the part of the message it reads, three letters at a time.

```text
AUG  GUC  AGU  CAU  GGA  UCA  CGA  UAA
Met  Val  Ser  His  Gly  Ser  Arg  Stop
```

See how serine shows up twice? Rewind a little and watch for `AGU` and `UCA`. Two different spellings give you the same amino acid.

At `UAA`, the chain is seven amino acids long. There’s no eighth one coming. A release factor helps the ribosome let go of the chain.

## Look around

Drag to orbit, scroll to zoom, or click a structure to see what it does. Dragging the timeline pauses playback so you can take your time.

| Key | Where it takes you |
| --- | --- |
| **1** | Transcription · watch RNA polymerase copy a stretch of DNA |
| **2** | Nuclear export · follow the mRNA through a pore |
| **3** | Initiation · find the start codon, AUG |
| **4** | Elongation · watch tRNAs deliver amino acids |
| **5** | Termination · see the finished chain come free |

**Space** plays or pauses. **H** hides or brings back the controls. **Esc** closes the inspector.

The shapes, distances and timing are simplified so you can see how the pieces fit together.

## Run it locally

Use a recent Node.js LTS release and a browser with WebGL 2 enabled. No API key needed.

```sh
git clone https://github.com/CopyNinja07-07/rna-translation-3d.git
cd rna-translation-3d
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For a production build, run `npm run build`. The static site lands in `dist/`.

Curious how it works? Start with [the codons and stages](src/data/biologyData.ts), then see [how Three.js builds the molecules](src/scene/molecularModels.ts) and [how React connects the controls](src/App.tsx).

## Type and artwork

The cover is a studio render inspired by the ribosome view. The explorer uses [Plus Jakarta Sans](https://github.com/google/fonts/tree/main/ofl/plusjakartasans) and [IBM Plex Mono](https://github.com/google/fonts/tree/main/ofl/ibmplexmono). Both are served locally, with their [font files and licenses](public/fonts) included.
