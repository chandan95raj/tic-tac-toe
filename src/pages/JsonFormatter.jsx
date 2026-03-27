import React, { useState } from "react";

export default function JsonFormatter() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const formatJSON = () => {
    try {
      const parsed = JSON.parse(input);
      setOutput(JSON.stringify(parsed, null, 2));
    } catch (err) {
      setOutput("Invalid JSON ❌");
    }
  };

  return (
    <div>
      <textarea
        placeholder="Paste JSON here..."
        value={input}
        onChange={(e) => setInput(e.target.value)}
      />
      <button onClick={formatJSON}>Format</button>
      <pre>{output}</pre>
    </div>
  );
}