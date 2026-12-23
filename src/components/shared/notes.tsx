import Markdown from "react-markdown";

export const Notes = ({ text }: { text: string }) => (
  <div className="prose-notes">
    <Markdown>{text}</Markdown>
  </div>
);
