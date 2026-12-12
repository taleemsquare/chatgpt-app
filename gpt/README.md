# Custom GPT package

Create at https://chatgpt.com/gpts/editor (needs a ChatGPT Plus/Team/Enterprise account; publishing to the GPT Store needs a verified builder profile).

| Builder field | Value |
| --- | --- |
| Name | `name.txt` |
| Description | `description.txt` (179 characters, limit 300) |
| Instructions | paste `instructions.md` (about 4,000 characters, limit 8,000) |
| Conversation starters | the 4 lines of `conversation-starters.txt` |
| Profile picture | `profile-image.png` (the TaleemSquare logo, 192 px). Upload a 512 px square export of the logo if you have one. |
| Capabilities | turn OFF Web Browsing, Image generation and Code Interpreter. Keep it to the Actions. |
| Actions > Create new action | paste `openapi.yaml`. Authentication: None. Privacy policy: `privacy-url.txt` (https://apps.taleemsquare.com/privacy) |
| Additional settings | untick "Use conversation data in your GPT to improve our models" if you prefer; the app stores nothing either way |

Before publishing: deploy the server so `https://apps.taleemsquare.com` answers, then use "Test" in the Actions editor for `findSkillsCheck`, `practiceQuestions` and `makeWorksheet`. Links from the GPT carry `utm_source=chatgpt_gpt`.
Category suggestion: Education.
