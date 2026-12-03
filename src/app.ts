import "./style.css";

// Milestone 1: page shell only. The figure, the written proof and the player
// are generated from proofs/I.1.ts in the next milestones.

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node as T;
}

el("proof-eyebrow").textContent = "Book I · Proposition 1 · Problem";
el("proof-title").textContent =
  "On a given finite straight line, to construct an equilateral triangle.";
