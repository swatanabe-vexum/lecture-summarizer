# プロンプト・構造化出力仕様書 (docs/PROMPTS.md)

本アプリが Gemini 3.5 Flash に送信しているプロンプトおよび JSON Schema の詳細です。

---

## 1. プロンプトテキスト

```text
音声ファイルを解析し、以下の指示に従って「文字起こし」「3行要約」「箇条書きの要点」を日本語で作成してください。
講義名/タイトル: {入力された講義タイトル}

【指示】
1. transcription (文字起こし全文): 音声の内容を忠実に、かつ読みやすくテキスト化してください。
2. summary (3行要約): 講義全体の要約を、必ず【厳密に3つの文（改行コード\nで区切られた3つの短い行）】として作成してください。4行以上出力してはいけません。1つの文あたり約50文字以内で、簡潔かつ明確に記述してください。
3. keyPoints (要点): 講義の重要ポイントを3個〜5個の箇条書き用の配列として抽出してください。各項目には「・」などの箇条書き記号は含めないでください。
```

---

## 2. 構造化レスポンス用 JSON Schema (`responseSchema`)

Vite アプリから API に送信されるリクエストの `generationConfig` オプションには、以下の JSON Schema が定義されています。これにより、AIはマークダウン記法（\`\`\`jsonなど）を含まない純粋な JSON 形式だけでデータを応答します。

```json
{
  "responseMimeType": "application/json",
  "responseSchema": {
    "type": "OBJECT",
    "properties": {
      "transcription": { 
        "type": "STRING", 
        "description": "音声ファイルの正確な全文文字起こし" 
      },
      "summary": { 
        "type": "STRING", 
        "description": "音声内容の要約。必ず【厳密に3つの文章（改行コード\\nで区切られた3行のみ）】で構成され、4行以上や余計な解説、空行などは絶対に含めないこと。各行は50文字程度で簡潔に書くこと。" 
      },
      "keyPoints": {
        "type": "ARRAY",
        "items": { "type": "STRING" },
        "description": "重要ポイントの箇条書き（3〜5個）の配列。各要素に箇条書き記号を含めないこと。"
      }
    },
    "required": ["transcription", "summary", "keyPoints"]
  }
}
```

---

## 3. 動作の根拠・参考ドキュメントURL
- **Structured Outputs (Gemini API)**:
  Gemini 1.5/2.0/2.5/3.5 でスキーマ通りの安全なJSONを出力させるための「構造化出力」に関する公式開発者用ガイドです。
  [https://ai.google.dev/gemini-api/docs/structured-outputs?lang=node](https://ai.google.dev/gemini-api/docs/structured-outputs?lang=node)
- **Audio Multimodal Guide**:
  音声ファイルを直接Base64で送信し、マルチモーダル入力として認識させるための公式仕様です。
  [https://ai.google.dev/gemini-api/docs/audio?lang=node](https://ai.google.dev/gemini-api/docs/audio?lang=node)
