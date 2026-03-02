# AGENTS.md - Development Guidelines for arkui_a2ui

A2UI Protocol Implementation for HarmonyOS ArkUI.

## Build Commands

```bash
npm run start          # hvigor build
npm run dev            # hvigor build -w (watch mode)
hvigor build --mode debug  # Debug build
hvigor clean           # Clean build artifacts
```

**DevEco Studio**: Build > Build Haps(s) or Run > Run 'entry'

## Linting

Configured in `code-linter.json5`. Runs automatically during build. Key rules:
- Security: No unsafe cryptographic algorithms (AES, hash, RSA, DSA, DH, 3DES)
- TypeScript: @typescript-eslint/recommended
- Performance: @performance/recommended
- ArkTS: Avoid `any`/`unknown`; use explicit types (arkts-no-any-unknown)

## Testing

Tests use **Hypium** framework in `entry/src/ohosTest/ets/test/`.

```bash
# Run all tests via DevEco Studio:
# 1. Run > Edit Configurations...
# 2. Select "LocalUnitTest" or "IntegrationTest" under "OhosTest"
# 3. Click Run

# Run a specific test: Click green arrow next to test function
```

Test files: LocalUnit.test.ets, IntegrationTest.test.ets, A2UITest.test.ets

## Code Style Guidelines

### Language & Framework
- **Language**: ArkTS (TypeScript-based)
- **UI Framework**: ArkUI
- **Target SDK**: HarmonyOS 6.0.1 (API 21)

### Import Order
```typescript
import { JSON } from '@kit.ArkTS';        // External framework
import { Catalog } from './Catalog';       // Relative imports
import { RequestRecord } from './model/RequestRecord';  // Models last
```

### Naming Conventions
```typescript
// Files: PascalCase for components, camelCase for utilities
A2UIRenderer.ets      // Component struct
LLMHttpService.ets    // Service class
jsonUtils.ets         // Utility

// Structs/Classes: PascalCase
export struct A2UIRenderer { }
export class Catalog { }

// Variables, Constants: camelCase (UPPER_SNAKE for config)
let surfaceData: SurfaceData = {};
const MAX_RETRY_COUNT = 3;

// Component Props: camelCase
@Prop initialData?: string = "";
@State private surfaceData: SurfaceData = {};
```

### Type Definitions
```typescript
// Explicit types
let count: number = 0;

// Interfaces for object shapes
interface SurfaceData {
  components?: A2UIComponentData[];
  lastUpdate?: number;
}

// Type aliases for unions
type A2UIValueType = string | number | boolean | null | undefined;

// Record for dictionary types
properties: Record<string, A2UIValueType> = {};
```

### Component Structure
```typescript
@Component
struct ComponentName {
  @Prop value: string = '';
  @State internalState: number = 0;
  private config: Record<string, any> = {};

  aboutToAppear(): void { this.initialize(); }
  aboutToDisappear(): void { this.cleanup(); }

  public updateState(data: Record<string, any>): void { }
  private initialize(): void { }

  build() { Column() { } }
}
```

### Error Handling
```typescript
try {
  let parsed = JSON.parse(this.initialData);
} catch (error) {
  console.error('解析初始数据失败:', error);
}

static get(type: string): CatalogItem | undefined {
  if (!type || typeof type !== 'string') {
    console.error('Catalog get: 无效的组件类型:', type);
    return undefined;
  }
  return Catalog.items.get(type);
}

function processData(input: unknown): Result {
  if (!input) return { success: false, error: 'Input required' };
}
```

### UI Component Patterns
```typescript
@Builder
function buildButton(properties: Record<string, A2UIValueType>) {
  Button(properties.text as string)
    .onClick(() => handlePress(properties.onPress));
}

Catalog.register({
  type: 'button',
  componentBuilder: wrapBuilder(buildButton),
  schema: buttonSchema
});

const buttonSchema: A2UIComponentSchema = {
  type: 'button',
  properties: {
    text: { type: 'string', required: true },
    disabled: { type: 'boolean' }
  },
  required: ['text']
};
```

### Logging
```typescript
console.log(`[A2UIRenderer] 流式进度: ${progress.surfaceId}`);
console.warn('A2UIRenderer: 解析的初始数据不是对象或数组');
console.error('解析初始数据失败:', error);
```

### Documentation
```typescript
import { Catalog } from './Catalog';  // 组件注册表

/**
 * 注册组件到Catalog
 * @param item - 组件项，包含类型、构建器和Schema
 */
static register(item: CatalogItem): void { }
```

## Project-Specific
- A2UI Protocol: JSON-based UI description
- Components: Must register in `Catalog`
- Validation: Use `A2UISchemaValidator`
- LLM: HTTP and RCP transport support
- Streaming: Real-time UI updates for LLM responses
- Component children rule: every component must accept `children` when present; if `children` is empty, render from props instead. Children always override props content.

## Skills
A skill is a set of local instructions to follow that is stored in a `SKILL.md` file. Below is the list of skills that can be used. Each entry includes a name, description, and file path so you can open the source for full instructions when using a specific skill.
### Available skills
- fix-component: Fix or add A2UI components (style/behavior). Use only when explicitly called; includes updating mock JSONL and agent prompts/shots when properties change. (file: /home/guodong/a2ui/skills/fix-component/SKILL.md)
- schema-fit: Rework solution design or component plan when explicitly called; uses latest agent history, proposes new direction, then invokes fix-component or rewrites agentprompt.txt after approval. (file: /home/guodong/a2ui/skills/schema-fit/SKILL.md)

## Notes
- HarmonyOS native project (cannot run in browser/Node.js)
- .ets files: ArkTS (compiled to Ark bytecode)
- Resources: `entry/src/main/resources/`
- API keys: `entry/src/main/resources/rawfile/api_config.json`
