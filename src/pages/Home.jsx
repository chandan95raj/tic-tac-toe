// App.jsx
import React, { useState, useEffect } from "react";
import "../App.css";

export default function Home() {
  const [username, setUsername] = useState("");
  const [savedUser, setSavedUser] = useState(null);
  const [links, setLinks] = useState([]);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");

  useEffect(() => {
    const data = JSON.parse(localStorage.getItem("bioData"));
    if (data) {
      setSavedUser(data.username);
      setLinks(data.links);
    }
  }, []);

  const handleCreate = () => {
    if (!username) return;
    const data = { username, links: [] };
    localStorage.setItem("bioData", JSON.stringify(data));
    setSavedUser(username);
  };

  const addLink = () => {
    if (!title || !url) return;
    const updated = [...links, { title, url }];
    setLinks(updated);
    localStorage.setItem(
      "bioData",
      JSON.stringify({ username: savedUser, links: updated })
    );
    setTitle("");
    setUrl("");
  };

  if (!savedUser) {
    return (
      <div className="center">
        <div className="card">
          <h2>Create Your Bio Page</h2>
          <input
            placeholder="Enter username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <button onClick={handleCreate}>Create</button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="container">
        <div className="profile">
          <div className="avatar">{savedUser[0]?.toUpperCase()}</div>
          <h1>@{savedUser}</h1>
        </div>

        <div className="card">
          <input
            placeholder="Link Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            placeholder="https://example.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button onClick={addLink}>Add Link</button>
        </div>

        <div className="links">
          {links.map((link, index) => (
            <a key={index} href={link.url} target="_blank" rel="noreferrer">
              <div className="linkCard">{link.title}</div>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}