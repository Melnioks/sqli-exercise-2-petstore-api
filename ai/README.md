# Exercise 3 · Working with AI

[Exercise 1 · Web Automation](https://github.com/Melnioks/playwright-web-01) | [Exercise 2 · Data Handling in APIs](https://github.com/Melnioks/sqli-exercise-2-petstore-api)

## 1. Bon-Bon and the Petstore validator

I challenged Codex’s proposal to share a validator between the code and its test. Would the test still pass if both dropped a pet named Bon-Bon? Codex withdrew the proposal. In a later offline experiment, Codex deliberately excluded hyphenated names. The shared check passed with four pets. The independent check expected five and caught the error.

[Original messages](transcript.md#1-bon-bon-and-the-petstore-validator) · [Verification](verification.md#1-bon-bon-and-the-petstore-validator)

## 2. Choosing the right Wikipedia article

In a local replay, a search for automation opened a video game article. I accepted Codex’s fix to match the URL origin and path exactly. All five link checks passed.

[Original messages](transcript.md#2-choosing-the-right-wikipedia-article) · [Verification](verification.md#2-choosing-the-right-wikipedia-article)

## 3. Mock data and manual CAPTCHA

Codex proposed waiting for manual CAPTCHA completion. I asked for separate settings for that wait and mock data, then raised a possible conflict. With both enabled, the test resumed after a simulated challenge and attached a screenshot.

[Original messages](transcript.md#3-mock-data-and-manual-captcha) · [Verification](verification.md#3-mock-data-and-manual-captcha)

## AI risks and rules I would set for my QA team

- **Confidentiality**  
  **Risk** — Logs in prompts can expose API keys or personal data.  
  **Rule** — Use guardrails to block secrets and allow only synthetic or anonymized data.

- **Incorrect output**  
  **Risk** — An AI-generated test can copy faulty logic from the code and still pass.  
  **Rule** — Verify that the test fails on a known defect and passes after the fix.

- **Maintainability**  
  **Risk** — Hidden assumptions make tests hard to update when requirements change.  
  **Rule** — Link each generated test to agreed acceptance criteria, including edge cases.
