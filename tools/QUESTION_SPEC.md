# Question bank spec (Security+ SY0-701)

The learner comes from sales/marketing, is in the Google Cybersecurity Certificate (course 5 of 9), and takes CompTIA Security+ **SY0-701** by 30 April 2027. English is not their first language. They use these questions every day in a study app.

## File format (one JSON file, UTF-8)

```json
{
  "domain": "2 and 4",
  "concepts": [
    {
      "obj": "2.1",
      "title": "Who attacks, and why",
      "points": [
        "**Nation-state** actors have big budgets and want long, secret access (espionage).",
        "... 3 to 5 points, one or two short sentences each, key terms in **bold** ..."
      ],
      "example": "One short real-world style example in 1-2 sentences.",
      "terms": [["APT", "Advanced persistent threat"], ["...", "..."]],
      "deep": ["5-8 deeper points ('Read more'), key terms in **bold**"],
      "tips": ["2-3 exam tips, e.g. If the question says 'without user action', think **worm**."]
    }
  ],
  "questions": [
    {
      "id": "2.1-p01",
      "obj": "2.1",
      "set": "practice",
      "q": "Question stem.",
      "options": ["A", "B", "C", "D"],
      "answer": 2,
      "why": ["why option 0 is wrong", "why option 1 is wrong", "why option 2 is RIGHT", "why option 3 is wrong"],
      "source": {"title": "NIST SP 800-61r3, Incident Response Recommendations", "url": "https://csrc.nist.gov/pubs/sp/800/61/r3/final"}
    }
  ]
}
```

- `id`: `<obj>-p<NN>` for practice, `<obj>-v<NN>` for vault (e.g. `2.1-p01`, `2.1-v08`). Unique.
- `set`: `practice` (daily spaced repetition) or `vault` (never shown in daily review; used once each for an honest weekly score). Vault questions must test the same objective with **different scenarios and wording** from the practice questions (not rephrased copies).
- `answer`: index 0-3 of the correct option. Spread positions evenly (each position about 25%).
- `why`: 4 entries, same order as `options`. Each wrong one says plainly why it is wrong *for this question* (what it really is). The right one says why it is right. 1-2 short sentences each, simple English (short sentences, common words, explain any acronym).
- `deep` (optional, required for SY0-801 extra topics): 4-10 points. Deeper detail than `points`: sub-bullets that `points` skipped, differences between look-alike terms. Do not repeat `points`.
- `tips` (optional, required for SY0-801 extra topics): 1-4 exam tips about how questions are worded.
- **SY0-801 extra topics** (`1.5`, `2.6`, `2.7`, `2.8`, `3.5`, `4.10`, `4.11`, `4.12`, `5.7`): `practice` questions only (no vault), because they are not on SY0-701 and must not change the practice score. Cover only content that is new in SY0-801.
- `concepts`: exactly one card per objective in your file. A 60-second read: 3-5 points + example, at most ~150 words total. `terms` optional (2-6 acronyms).

## Quality rules (strict)

1. Exactly one option is clearly correct using **CompTIA SY0-701 terminology and the official objectives**. If an expert could argue for two options, rewrite.
2. About half the questions are short scenarios ("A company...", "An analyst sees..."), like the real exam. The rest are direct concept checks. Stems 1-3 sentences.
3. Cover the sub-topics listed under each objective in the official SY0-701 objectives broadly; do not write 5 questions on one term.
4. Distractors are real, plausible security terms from the same family (e.g. other malware types), never jokes or obviously silly.
5. The correct option must NOT usually be the longest. Keep options similar in length.
6. No "all of the above" / "none of the above". No trick negatives unless written as "Which ... is NOT ..." in capitals, and use these rarely (max 1 per objective).
7. Use SY0-701 terms. Do not use terms that exist only in older exams.
8. Facts must be correct and current (e.g. TLS 1.3, WPA3, CVSS v3.1/v4.0 base score ranges, NIST incident response phases as CompTIA lists them: preparation, detection, analysis, containment, eradication, recovery, lessons learned).
9. `source`: a trusted, stable public source that supports the correct answer. Use ONLY URLs from this list (pick the most relevant; the title can name the specific term/section):
   - CompTIA SY0-701 objectives: https://assets.ctfassets.net/82ripq7fjls2/6TYWUym0Nudqa8nGEnegjG/0f9b974d3b1837fe85ab8e6553f4d623/CompTIA-Security-Plus-SY0-701-Exam-Objectives.pdf
   - NIST CSRC Glossary: https://csrc.nist.gov/glossary  (title like "NIST CSRC Glossary: watering hole attack")
   - NIST SP 800-53r5: https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final
   - NIST SP 800-40r4 (patch management): https://csrc.nist.gov/pubs/sp/800/40/r4/final
   - NIST SP 800-88r2 (media sanitization, Sep 2025, replaced r1): https://csrc.nist.gov/pubs/sp/800/88/r2/final
   - NIST SP 800-92 (log management): https://csrc.nist.gov/pubs/sp/800/92/final
   - NIST SP 800-115 (security testing): https://csrc.nist.gov/pubs/sp/800/115/final
   - NIST SP 800-207 (zero trust): https://csrc.nist.gov/pubs/sp/800/207/final
   - NIST SP 800-86 (forensics): https://csrc.nist.gov/pubs/sp/800/86/final
   - NIST SP 800-94 (IDPS): https://csrc.nist.gov/pubs/sp/800/94/final
   - NIST SP 800-41r1 (firewalls): https://csrc.nist.gov/pubs/sp/800/41/r1/final
   - NIST SP 800-30r1 (risk assessment): https://csrc.nist.gov/pubs/sp/800/30/r1/final
   - NIST SP 800-128 (configuration management): https://csrc.nist.gov/pubs/sp/800/128/upd1/final
   - NIST Cybersecurity Framework: https://www.nist.gov/cyberframework
   - MITRE ATT&CK: https://attack.mitre.org/
   - OWASP Top 10: https://owasp.org/Top10/
   - OWASP Cheat Sheet Series: https://cheatsheetseries.owasp.org/
   - CISA #StopRansomware: https://www.cisa.gov/stopransomware
   - CISA Known Exploited Vulnerabilities: https://www.cisa.gov/known-exploited-vulnerabilities-catalog
   - FIRST CVSS: https://www.first.org/cvss/
   - CVE program: https://www.cve.org/
   - CIS Benchmarks: https://www.cisecurity.org/cis-benchmarks
   - CIS Controls: https://www.cisecurity.org/controls
   - RFC 7208 SPF: https://www.rfc-editor.org/rfc/rfc7208 ; RFC 6376 DKIM: https://www.rfc-editor.org/rfc/rfc6376 ; RFC 9989 DMARC (May 2026, replaced RFC 7489): https://www.rfc-editor.org/rfc/rfc9989.html ; RFC 4120 Kerberos: https://www.rfc-editor.org/rfc/rfc4120 ; RFC 2865 RADIUS: https://www.rfc-editor.org/rfc/rfc2865 ; RFC 8446 TLS 1.3: https://www.rfc-editor.org/rfc/rfc8446 ; RFC 5424 Syslog: https://www.rfc-editor.org/rfc/rfc5424 ; RFC 6749 OAuth 2.0: https://www.rfc-editor.org/rfc/rfc6749 ; RFC 4253 SSH: https://www.rfc-editor.org/rfc/rfc4253 ; RFC 8484 DNS over HTTPS: https://www.rfc-editor.org/rfc/rfc8484 ; RFC 4033 DNSSEC: https://www.rfc-editor.org/rfc/rfc4033 ; RFC 6238 TOTP: https://www.rfc-editor.org/rfc/rfc6238 ; RFC 4226 HOTP: https://www.rfc-editor.org/rfc/rfc4226 ; RFC 8705? NO (do not use RFCs not in this list)
   - SAML 2.0 (OASIS): https://docs.oasis-open.org/security/saml/v2.0/
   - OpenID Connect Core: https://openid.net/specs/openid-connect-core-1_0.html
   - Wi-Fi Alliance security (WPA3): https://www.wi-fi.org/discover-wi-fi/security
   - CompTIA Security+ V8 (SY0-801) page: https://www.comptia.org/en-us/certifications/security/v8/
   - NIST SP 800-61r3 (Apr 2025, replaced r2): https://csrc.nist.gov/pubs/sp/800/61/r3/final
   - NIST SP 800-63B-4 (Aug 2025, replaced 800-63-3): https://csrc.nist.gov/pubs/sp/800/63/b/4/final
   - NIST AI 100-2 E2025 (adversarial ML): https://csrc.nist.gov/pubs/ai/100/2/e2025/final
   - OWASP Top 10 for LLM Applications: https://genai.owasp.org/llm-top-10/
   - MITRE ATLAS: https://atlas.mitre.org/
   - NIST AI RMF: https://www.nist.gov/itl/ai-risk-management-framework
   - FIDO Alliance passkeys: https://fidoalliance.org/passkeys/
   - CISA: https://www.cisa.gov/
   If nothing else fits, use the CompTIA objectives PDF and name the objective bullet in the title.

## How to work

1. You may WebFetch the CompTIA objectives PDF above to get the exact sub-bullets for your objectives.
2. Write the file.
3. Run `python3 -I /home/claude/sp/tools/validate.py <your file>` and fix every ERROR and WARN.
4. Self-audit as a strict exam reviewer: answer each question yourself without looking at `answer`, compare, and fix any mismatch or any question where two options could be right. Check every `why` matches its option.
5. Write only your own file. Do not touch other files.
