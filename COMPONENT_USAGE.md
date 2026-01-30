# Component Usage

This file is intended to be injected into LLM prompts as the usage reference for A2UI components.

## maincard

A section card with a title and 2–4 items. Each item can show a description and an optional light “reason” line. Items may show a right-facing chevron to indicate navigation (use `showArrow: true` or provide `onPress`).

### Props

- `title` (string): Card title.
- `items` (array): List of item objects.
  - `title` (string): Item title.
  - `description` (string, optional): Main description.
  - `reason` (string, optional): Light secondary text.
  - `showArrow` (boolean, optional): Show chevron.
  - `onPress` (string, optional): Event id; implies chevron.

### Example (A2UI v0.9)

```json
{
  "id": "hero-maincard",
  "component": "maincard",
  "extraProperties": {
    "title": "失眠缓解方法",
    "items": [
      {
        "title": "热牛奶",
        "description": "温热饮品帮助放松",
        "reason": "促进褪黑素分泌",
        "showArrow": true
      },
      {
        "title": "听音乐",
        "description": "舒缓旋律降低压力"
      },
      {
        "title": "播放白噪声",
        "description": "掩盖环境噪音",
        "onPress": "playWhiteNoise"
      }
    ]
  }
}
```
