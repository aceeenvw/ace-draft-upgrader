# ⊹ ACE DRAFT UPGRADER ⊹

Polish your SillyTavern draft with persona, character, lorebook and chat context, without sending it. The upgrade replaces the text in the input so you can review it before you send.

## Installation

In SillyTavern **1.18.0+**, open **Extensions → Install Extension** and paste:

```text
https://github.com/aceeenvw/ace-draft-upgrader
```

Use your current Chat Completion connection or a saved Chat or Text Completion profile from Connection Profiles. Prompts follow your active Chat Completion preset.

## Upgrading a draft

1. Write a draft, then open **DRAFT UPGRADER** from the magic-wand menu.
2. Choose **Model**, **Target length**, **Context**, **Preset prompts** and **Upgrade instruction**.
3. Press **Upgrade**. The draft is replaced, and your choices become the new defaults.

**UP** beside Send upgrades the draft in one tap with those defaults. On desktop, you can also set a keyboard shortcut. During generation, **Stop** is available from UP, the dialog or Retry.

## Length and token budget

- **Target length:** about 50, 200 or 500 words, or a custom 1–5000.
- **Token budget:** keep **Default for this length**, or choose **Custom** for 1–128000 tokens.

Reasoning models may spend part of the budget on thinking, so a larger custom budget gives them more room. Word targets are approximate, and a low token cap can cut the text short.

## Undo, Retry and Last upgrade

After an upgrade, **Undo** and **Retry** appear above the input. **Undo** brings back your original draft. **Retry** generates again from that original with the same settings, and keeps the previous result if it fails or you stop it.

**Last upgrade** sits at the top of the wand dialog. Expand it to switch between the upgrade and your original, copy either, or use Undo and Retry. If you edit the input, Undo and Retry turn off, but both texts stay in Last upgrade. The pair is cleared when you send, clear the input, switch chats or reload.

## Settings

Open **Extensions → ⊹ ACE DRAFT UPGRADER ⊹** to set **Quick upgrade button**, **Draft word counter**, **Keyboard shortcut** and **Default instruction**. Instructions support macros such as `{{user}}`.

**Auto-close quotes and formatting** is off by default. When it's on, typing a double quote, asterisk, backtick or bracket `[] () {} <>` adds the closing one with the cursor inside. Selected text gets wrapped, Backspace removes an empty pair, and repeating asterisks or backticks builds up to three layers.

English and Russian are supported.

## License & Credit

Licensed under [AGPL-3.0-or-later](./LICENSE). Forks and redistributions must keep the copyright, license and credit notices. A link back to this project is appreciated.

> [Ace Draft Upgrader](https://github.com/aceeenvw/ace-draft-upgrader) by **aceenvw**.
