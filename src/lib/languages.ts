export const LANGUAGES = [
  ["python", "Python"],
  ["java", "Java"],
  ["cpp", "C++"],
  ["javascript", "JavaScript"],
  ["typescript", "TypeScript"],
  ["go", "Go"],
  ["rust", "Rust"],
  ["csharp", "C#"],
  ["c", "C"],
  ["kotlin", "Kotlin"],
  ["swift", "Swift"],
  ["ruby", "Ruby"],
  ["sql", "SQL"],
] as const;
/** LeetCode's names for languages we know by another. */
const FROM_LEETCODE: Record<string, string> = {
  python3: "python", pythondata: "python", golang: "go",
  mysql: "sql", mssql: "sql", oraclesql: "sql", postgresql: "sql",
};
export const fromLeetCode = (lang: string) => FROM_LEETCODE[lang] ?? lang;
export const languageName = (id: string) => LANGUAGES.find(([key]) => key === id)?.[1] ?? id;
