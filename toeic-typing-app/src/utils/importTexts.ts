import type { PartOfSpeech, PracticalSentence } from "../data/practicalTexts";

export interface ParsedImportResult {
  suggestedTitle: string;
  description?: string;
  sentences: PracticalSentence[];
  warnings: string[];
}

export const SAMPLE_CSV_TEMPLATE = [
  "text,partOfSpeech,translation,readings",
  "book,名詞,本,ほん",
  "book,動詞,予約する,よやくする|よやく",
  "plan,名詞,計画,けいかく|よてい",
  "plan,動詞,計画する,けいかくする",
  "look at,,〜を見る,みる",
].join("\n");

/**
 * 英語・日本語・省略表記の品詞文字列を PartOfSpeech に正規化する。
 */
export function normalizePartOfSpeech(raw?: string): PartOfSpeech | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (!v) return undefined;

  if (["noun", "n", "名詞", "名"].includes(v)) return "noun";
  if (["verb", "v", "動詞", "動"].includes(v)) return "verb";
  if (["adjective", "adj", "形容詞", "形"].includes(v)) return "adjective";
  if (["adverb", "adv", "副詞", "副"].includes(v)) return "adverb";
  if (["phrase", "熟語", "熟", "idiom"].includes(v)) return "phrase";

  return undefined;
}

/**
 * RFC4180 相当の1行 CSV パーサー（ダブルクォートおよび "" エスケープ対応）
 */
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function splitReadings(raw?: string): string[] | undefined {
  if (!raw) return undefined;
  const parts = raw
    .split(/[|/、;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return parts.length > 0 ? parts : undefined;
}

function stripFileExtension(fileName: string): string {
  const cleaned = fileName.trim();
  const dotIdx = cleaned.lastIndexOf(".");
  return dotIdx > 0 ? cleaned.slice(0, dotIdx) : cleaned || "インポート教材";
}

function normalizeHeaderKey(header: string): string {
  return header.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

function detectCsvHeaderMap(cols: string[]): {
  text: number;
  partOfSpeech: number;
  translation: number;
  readings: number;
} | null {
  const normalized = cols.map(normalizeHeaderKey);
  const textIdx = normalized.findIndex((h) =>
    ["text", "word", "phrase", "english", "en", "英語", "単語", "熟語"].includes(
      h
    )
  );
  const transIdx = normalized.findIndex((h) =>
    [
      "translation",
      "meaning",
      "japanese",
      "ja",
      "日本語",
      "意味",
      "訳",
    ].includes(h)
  );
  if (textIdx === -1 && transIdx === -1) {
    return null;
  }

  const posIdx = normalized.findIndex((h) =>
    ["partofspeech", "pos", "品詞"].includes(h)
  );
  const readingsIdx = normalized.findIndex((h) =>
    ["readings", "reading", "kana", "読み", "かな", "よみ"].includes(h)
  );

  return {
    text: textIdx,
    partOfSpeech: posIdx,
    translation: transIdx,
    readings: readingsIdx,
  };
}

/**
 * CSV 文字列をパースして教材データへ変換する。
 */
export function parseImportedCsv(
  content: string,
  suggestedTitle = "インポート教材"
): ParsedImportResult {
  const withoutBom = content.replace(/^\uFEFF/, "");
  const rawLines = withoutBom.split(/\r?\n/);
  const warnings: string[] = [];
  const sentences: PracticalSentence[] = [];

  const nonEmptyLines: { lineNo: number; text: string }[] = [];
  rawLines.forEach((raw, idx) => {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    nonEmptyLines.push({ lineNo: idx + 1, text: trimmed });
  });

  if (nonEmptyLines.length === 0) {
    return {
      suggestedTitle,
      sentences: [],
      warnings: ["データ行が見つかりませんでした。"],
    };
  }

  const firstCols = parseCsvLine(nonEmptyLines[0].text);
  const headerMap = detectCsvHeaderMap(firstCols);
  const startIdx = headerMap ? 1 : 0;

  for (let i = startIdx; i < nonEmptyLines.length; i++) {
    const { lineNo, text: line } = nonEmptyLines[i];
    const cols = parseCsvLine(line);

    let text = "";
    let rawPos: string | undefined;
    let translation = "";
    let rawReadings: string | undefined;

    if (headerMap) {
      text = headerMap.text >= 0 ? cols[headerMap.text] ?? "" : "";
      rawPos =
        headerMap.partOfSpeech >= 0 ? cols[headerMap.partOfSpeech] : undefined;
      translation =
        headerMap.translation >= 0 ? cols[headerMap.translation] ?? "" : "";
      rawReadings =
        headerMap.readings >= 0 ? cols[headerMap.readings] : undefined;
    } else if (cols.length >= 4) {
      [text, rawPos, translation, rawReadings] = cols;
    } else if (cols.length === 3) {
      [text, translation, rawReadings] = cols;
    } else if (cols.length === 2) {
      [text, translation] = cols;
    } else {
      warnings.push(`${lineNo}行目: 列数が不足しているためスキップしました。`);
      continue;
    }

    text = text.trim();
    translation = translation.trim();

    if (!text || !translation) {
      warnings.push(
        `${lineNo}行目: 英語（text）または日本語（translation）が空のためスキップしました。`
      );
      continue;
    }

    const partOfSpeech = normalizePartOfSpeech(rawPos);
    const readings = splitReadings(rawReadings);

    sentences.push({
      text,
      translation,
      ...(partOfSpeech ? { partOfSpeech } : {}),
      ...(readings ? { readings } : {}),
    });
  }

  return {
    suggestedTitle,
    sentences,
    warnings,
  };
}

function normalizeJsonSentence(
  item: unknown,
  index: number,
  warnings: string[]
): PracticalSentence | null {
  if (!item || typeof item !== "object") {
    warnings.push(`${index + 1}件目: オブジェクト形式ではないためスキップしました。`);
    return null;
  }

  const obj = item as Record<string, unknown>;
  const text = typeof obj.text === "string" ? obj.text.trim() : "";
  const translation =
    typeof obj.translation === "string" ? obj.translation.trim() : "";

  if (!text || !translation) {
    warnings.push(
      `${index + 1}件目: text または translation が不足しているためスキップしました。`
    );
    return null;
  }

  const partOfSpeech =
    typeof obj.partOfSpeech === "string"
      ? normalizePartOfSpeech(obj.partOfSpeech)
      : undefined;

  let readings: string[] | undefined;
  if (Array.isArray(obj.readings)) {
    const cleaned = obj.readings
      .filter((r): r is string => typeof r === "string")
      .map((r) => r.trim())
      .filter((r) => r.length > 0);
    readings = cleaned.length > 0 ? cleaned : undefined;
  } else if (typeof obj.readings === "string") {
    readings = splitReadings(obj.readings);
  }

  return {
    text,
    translation,
    ...(partOfSpeech ? { partOfSpeech } : {}),
    ...(readings ? { readings } : {}),
  };
}

/**
 * JSON 文字列をパースして教材データへ変換する。
 * 配列形式・{ title?, description?, sentences: [] } 形式の両方に対応。
 */
export function parseImportedJson(
  content: string,
  suggestedTitle = "インポート教材"
): ParsedImportResult {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(content.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("JSON の形式が正しくありません。構文を確認してください。");
  }

  let title = suggestedTitle;
  let description: string | undefined;
  let rawItems: unknown[] = [];

  if (Array.isArray(parsed)) {
    if (
      parsed.length > 0 &&
      parsed[0] &&
      typeof parsed[0] === "object" &&
      "sentences" in (parsed[0] as Record<string, unknown>) &&
      Array.isArray((parsed[0] as Record<string, unknown>).sentences)
    ) {
      const firstSet = parsed[0] as Record<string, unknown>;
      if (typeof firstSet.title === "string" && firstSet.title.trim()) {
        title = firstSet.title.trim();
      }
      if (
        typeof firstSet.description === "string" &&
        firstSet.description.trim()
      ) {
        description = firstSet.description.trim();
      }
      rawItems = firstSet.sentences as unknown[];
      if (parsed.length > 1) {
        warnings.push(
          `複数セット（${parsed.length}件）が含まれていたため、先頭のセットのみ読み込みました。`
        );
      }
    } else {
      rawItems = parsed;
    }
  } else if (
    parsed &&
    typeof parsed === "object" &&
    Array.isArray((parsed as Record<string, unknown>).sentences)
  ) {
    const obj = parsed as Record<string, unknown>;
    if (typeof obj.title === "string" && obj.title.trim()) {
      title = obj.title.trim();
    }
    if (typeof obj.description === "string" && obj.description.trim()) {
      description = obj.description.trim();
    }
    rawItems = obj.sentences as unknown[];
  } else {
    throw new Error(
      "JSON は問題配列（[...]）または { sentences: [...] } 形式にしてください。"
    );
  }

  const sentences: PracticalSentence[] = [];
  rawItems.forEach((item, idx) => {
    const normalized = normalizeJsonSentence(item, idx, warnings);
    if (normalized) sentences.push(normalized);
  });

  return {
    suggestedTitle: title,
    description,
    sentences,
    warnings,
  };
}

/**
 * ファイル名と内容から自動的に CSV / JSON を判定してパースする。
 */
export function parseImportedFile(
  fileName: string,
  content: string
): ParsedImportResult {
  const suggestedTitle = stripFileExtension(fileName);
  const trimmed = content.replace(/^\uFEFF/, "").trimStart();
  const isJson =
    fileName.toLowerCase().endsWith(".json") ||
    trimmed.startsWith("{") ||
    trimmed.startsWith("[");

  if (isJson) {
    return parseImportedJson(content, suggestedTitle);
  }
  return parseImportedCsv(content, suggestedTitle);
}
