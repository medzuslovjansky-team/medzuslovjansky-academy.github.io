# Slovo grammar corpus and evaluation

## Grammar corpus

`src/data/slovo-grammar-corpus.json` contains 31 structured rules extracted or paraphrased from seven currently published, reference-marked Slovo Wiki pages. Every rule carries a source slug and retrieval terms. It covers noun cases and animacy, adjective agreement, verb aspect and tense, preposition government, word order, questions, pronouns, and orthography.

This corpus is source-derived, not independently peer-reviewed. The source pages remain the editorial authority. Do not silently expand these rules into paradigms or claim that the JSON is a complete grammar.

## Model evaluation

`tests/fixtures/slovo-grammar-gold.json` contains 30 prompts derived from the same seven published Wiki references. It is separate from the 200 dictionary lookup cases. Run the same prompt set against Flash, Pro and Ultra, saving one JSON object per line:

```json
{"id":"G001","tier":"flash","answer":"..."}
{"id":"G001","tier":"pro","answer":"..."}
{"id":"G001","tier":"ultra","answer":"..."}
```

Then run:

```bash
npm run evaluate:slovo -- responses.jsonl
```

The deterministic grader reports required-term coverage and whether an answer cites at least one retrieved knowledge marker `[K1]`. It is a screening metric only: keyword coverage is not semantic correctness. Human reviewers must inspect wrong, partial and high-impact answers before changing prompts or models.

## Answer grounding

The tutor now labels retrieved knowledge blocks `[K1]`, `[K2]`, etc. Its system prompt instructs the model to cite only supplied markers, avoid fabricated sources, and distinguish Academy-supported statements from general model knowledge. This does not guarantee that a model will always obey; the evaluation set is intended to expose failures.

## Wiki Researcher

Researcher drafts now include a source matrix, provenance, licence labels, access timestamps, bounded excerpts (24 words per source), and explicit comparison instructions. All collected sources remain unverified. The researcher still does not synthesize or approve findings automatically; AI synthesis is a separate editor action and publishing remains manual.

## Wiki editor

Before submission, the editor warns about a short summary, fewer than 120 words, fewer than two headings, or fewer than two sources. These are warnings, not hard blockers, so short formats remain possible with an explicit confirmation.
