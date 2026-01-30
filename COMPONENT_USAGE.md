# Component Usage

This file is intended to be injected into LLM prompts as the usage reference for A2UI components.

## actioncard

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
    "component": "actioncard",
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

## recommendgrid

A 2-column grid for a list of recommendations (5+ items). Each item shows an image block, name, and description. If no image is provided, a random gradient block is used.

### Props

- `items` (array): List of item objects.
  - `name` (string): Item name.
  - `description` (string, optional): Short description.
  - `src` (string, optional): Image URL. If missing, a gradient block is shown.

### Example

```json
{
  "id": "rec-grid",
  "component": "recommendgrid",
  "extraProperties": {
    "items": [
      { "name": "蓝莓芝士", "description": "轻甜奶香" },
      { "name": "抹茶拿铁", "description": "清新回甘", "src": "/img/matcha.jpg" }
    ]
  }
}
```

## choicegroup

A single-choice list for selecting one option (radio-style).

### Props

- `title` (string, optional): Group title.
- `items` (array): List of option objects.
  - `label` (string): Option label.
  - `value` (string): Option value.
- `selected` (string, optional): Currently selected value.
- `onPress` (string, optional): Event id fired when selection changes.

### Example

```json
{
  "id": "spec-choice",
  "component": "choicegroup",
  "extraProperties": {
    "title": "规格选项",
    "selected": "咖啡豆（中度烘焙）",
    "items": [
      { "label": "咖啡豆（中度烘焙）", "value": "咖啡豆（中度烘焙）" },
      { "label": "咖啡粉（细粉）", "value": "咖啡粉（细粉）" }
    ]
  }
}
```
