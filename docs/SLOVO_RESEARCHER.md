# Slovo Researcher V5.2

## Intended use

Researcher collects a bounded set of public source pages for an Academy editor. It is not a general Internet crawler and does not produce an endorsed answer. It creates a draft dossier with source links so an editor can verify facts and licence terms before reuse.

## Access

- Requires a valid Supabase Auth session.
- Requires membership in v5_dictionary_admins.
- Edge Function validates Origin and session itself.
- No provider API token is exposed to the browser.

## Source discovery

With no supplied URLs, the function searches Wikipedia (English) for up to five candidate pages. The editor may instead supply up to eight URLs. Each URL must use HTTPS and an exact allowlisted host:

- en.wikipedia.org, ru.wikipedia.org
- www.wikidata.org
- interslavic-dictionary.com
- steen.free.fr
- en.wiktionary.org, ru.wiktionary.org

Unknown domains, credentials in URLs, non-HTTPS URLs, non-443 ports and cross-domain redirects are blocked. Redirects are manual and limited to two same-host hops. Only HTML, JSON and plain text are accepted. Each response is limited to 1 MB and 15 seconds.

## Provenance and licences

Each source is stored in wiki_sources and attached to the created draft revision in wiki_revision_sources. It retains title, URL, publisher/attribution, licence label, access time, reliability status and editorial notes.

Wikipedia/Wiktionary text is labelled CC BY-SA 4.0; Wikidata is CC0 1.0. The InterSlavic dictionary source is labelled CC BY-SA 4.0 based on the source attribution record already used by the Academy import. Other allowed sources remain licence=unknown. The editor still needs to verify source-specific reuse terms before publication.

Dossier excerpts are capped at 24 words per source. Researcher never marks a source as approved or trustworthy.

## Workflow

1. Admin enters a topic or up to eight URLs.
2. Source collector fetches titles and short extracts.
3. Researcher stores a job in wiki_research_jobs.
4. A private Wiki page is created through wiki_create_page with status draft.
5. The collected sources are linked to that initial revision.
6. Editor verifies claims and licences, then uses the existing Wiki workflow to revise, submit and publish.

The function never calls an AI inference model, never auto-approves, and never auto-publishes. It does not consume NVIDIA/Cloudflare generation quota.

## Next stage

AI synthesis, multi-source claim comparison and research-plan execution are not part of V5.2. They should be a separately confirmed, budget-aware action using reviewed source manifests. The model must receive fetched source content as untrusted data and cite the source ID for every external claim.
