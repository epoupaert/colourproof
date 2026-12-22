# Colourproof

Euclid's *Elements* in the style of Oliver Byrne's 1847 colour edition, with figures you can handle.

**Live site: https://epoupaert.github.io/colourproof/**

Each proposition is drawn as a figure and told step by step, in Heath's translation of Euclid or in modern wording. Go through the proof one step at a time and watch the construction build up. Hover a step and the lines, circles and angles it names light up. Drag the given points and the whole figure follows, while everything the proof claims stays true.

So far the site covers the opening propositions of Book I, plus a small book of my own proofs.

## How it works

Each proof is a short TypeScript script in [`proofs/`](proofs), written with a fluent API (`src/api.ts`). The app checks every step against what it cites: a postulate, a definition, a common notion or an earlier proposition. From the same script it draws the figure and writes the prose in both wordings.

```ts
proof("I.1", { title: "Construct an equilateral triangle" })
  .given(segment("A", "B"))
  .construct(circle("A").through("B").as("α"), by(Post[3]))
  .construct(circle("B").through("A").as("β"), by(Post[3]))
  .let(point("C").on("α").on("β").leftOf("AB"), assumed("continuity"))
  ...
```

## Running it locally

```sh
npm install
npm run dev     # dev server at http://localhost:5173
npm test        # proof and app tests
npm run build   # static site in dist/
```

Every push to `main` runs the tests, then builds and publishes the site to GitHub Pages.
