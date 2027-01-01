# Proposal source note (recorded 2027-01-01; blocked item RD-032)

## Canonical proposal
The canonical proposal is the polished 16-page PDF
`bloodbridge-complete-project-proposal.pdf` (weights 35/30/15/12/8,
B+ demo — see `docs/adr/ADR-0000-canonical-proposal-source.md`).
It currently lives **outside this repository** (student's files);
the repo alone does not carry its spec.

## Editable source status
No editable proposal source (DOCX/LaTeX/HTML/markdown) exists in this
repository, and none was created under this item: reconstructing one by
retyping/converting the PDF would risk silently diverging from the
canonical values. When an editable source is added, it should live
in this folder (`docs/proposal/`), be generated from / checked
against the canonical PDF, and the PDF regenerated from it — one
source of truth, not two drifting copies.

## BLOCKED: instructor name unconfirmed
The proposal title page (p.1) and submission note (p.16) show
"M. Shahbaz Ali (subject to confirmation)", and README repeats that
flag. **This name is NOT confirmed and must not be asserted as the
instructor's name.**

Exact decision needed from the user (Baba/Zain): confirm the
correct instructor name for Mobile Application Development (UMT) —
either confirming "M. Shahbaz Ali" is correct, or providing the
correct name/title as it should appear on the title page.

After that decision: update proposal title page + submission note
(remove "(subject to confirmation)"), update README line, regenerate
the PDF, and only then mark RD-032 DONE. Do not submit with the
parenthetical still present. No name has been invented or changed
by this note.

## Addendum (RD-024, 2027-01-01)

`docs/proposal/ADDENDUM-2027-01-01.md` records, repo-side only, the
WHO/PBTA pinpoints (from `docs/REFERENCES-AND-SUCCESS-CRITERIA.md`),
the honestly-uncited compatibility chart, and the unnamed §4
existing-systems comparison with its two honest correction routes.
The PDF has **not** been updated; fold the addendum in when an
editable source exists and the instructor name is confirmed.
