import { useState, useRef, useCallback } from "react";

const ImageCompressor = () => {
    const [images, setImages] = useState([]);
    const [quality, setQuality] = useState(80);
    const [maxWidth, setMaxWidth] = useState(1920);
    const [maxHeight, setMaxHeight] = useState(1080);
    const [outputFormat, setOutputFormat] = useState("auto");
    const [maintainAspectRatio, setMaintainAspectRatio] = useState(true);
    const [stripMetadata, setStripMetadata] = useState(true);
    const [isDragging, setIsDragging] = useState(false);
    const [activeTab, setActiveTab] = useState("upload");
    const fileInputRef = useRef(null);
    const dropZoneRef = useRef(null);

    const formatBytes = (bytes) => {
        if (!bytes || bytes === 0) return "0 B";
        const k = 1024;
        const sizes = ["B", "KB", "MB", "GB"];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
    };

    const compressionRatio = (original, compressed) => {
        if (!compressed) return null;
        return (((original - compressed) / original) * 100).toFixed(1);
    };

    const compressImage = useCallback(
        (file) => {
            return new Promise((resolve) => {
                const reader = new FileReader();
                reader.readAsDataURL(file);
                reader.onload = (e) => {
                    const img = new Image();
                    img.src = e.target.result;
                    img.onload = () => {
                        const canvas = document.createElement("canvas");
                        let width = img.width;
                        let height = img.height;

                        if (maintainAspectRatio) {
                            if (width > maxWidth || height > maxHeight) {
                                const ratio = Math.min(maxWidth / width, maxHeight / height);
                                width = Math.round(width * ratio);
                                height = Math.round(height * ratio);
                            }
                        } else {
                            width = Math.min(width, maxWidth);
                            height = Math.min(height, maxHeight);
                        }

                        canvas.width = width;
                        canvas.height = height;
                        const ctx = canvas.getContext("2d");
                        ctx.drawImage(img, 0, 0, width, height);

                        let mimeType = "image/jpeg";
                        if (outputFormat === "auto") {
                            mimeType = file.type === "image/png" ? "image/png" : "image/jpeg";
                        } else if (outputFormat === "png") {
                            mimeType = "image/png";
                        } else if (outputFormat === "webp") {
                            mimeType = "image/webp";
                        } else if (outputFormat === "jpeg") {
                            mimeType = "image/jpeg";
                        }

                        const qualityValue = mimeType === "image/png" ? undefined : quality / 100;
                        const dataUrl = canvas.toDataURL(mimeType, qualityValue);

                        fetch(dataUrl)
                            .then((r) => r.blob())
                            .then((blob) => {
                                resolve({ blob, dataUrl, size: blob.size, width, height, mimeType });
                            });
                    };
                };
            });
        },
        [quality, maxWidth, maxHeight, outputFormat, maintainAspectRatio]
    );

    const processFiles = useCallback(
        async (files) => {
            const fileArray = Array.from(files).filter((f) => f.type.startsWith("image/"));
            if (!fileArray.length) return;

            const newImages = fileArray.map((file) => ({
                id: `${Date.now()}-${Math.random()}`,
                file,
                name: file.name,
                originalSize: file.size,
                originalUrl: URL.createObjectURL(file),
                status: "pending",
                compressedSize: null,
                compressedUrl: null,
                width: null,
                height: null,
            }));

            setImages((prev) => [...prev, ...newImages]);
            setActiveTab("results");

            for (const imgData of newImages) {
                setImages((prev) =>
                    prev.map((img) => img.id === imgData.id ? { ...img, status: "compressing" } : img)
                );
                try {
                    const result = await compressImage(imgData.file);
                    const ext = result.mimeType === "image/png" ? ".png" : result.mimeType === "image/webp" ? ".webp" : ".jpg";
                    const baseName = imgData.name.replace(/\.[^/.]+$/, "");
                    setImages((prev) =>
                        prev.map((img) =>
                            img.id === imgData.id
                                ? { ...img, status: "done", compressedSize: result.size, compressedUrl: result.dataUrl, compressedBlob: result.blob, compressedName: baseName + "_compressed" + ext, width: result.width, height: result.height }
                                : img
                        )
                    );
                } catch {
                    setImages((prev) =>
                        prev.map((img) => img.id === imgData.id ? { ...img, status: "error" } : img)
                    );
                }
            }
        },
        [compressImage]
    );

    const handleDrop = useCallback((e) => {
        e.preventDefault();
        setIsDragging(false);
        processFiles(e.dataTransfer.files);
    }, [processFiles]);

    const downloadImage = (img) => {
        const a = document.createElement("a");
        a.href = img.compressedUrl;
        a.download = img.compressedName;
        a.click();
    };

    const downloadAll = () => {
        images.filter((img) => img.status === "done").forEach((img) => downloadImage(img));
    };

    const removeImage = (id) => setImages((prev) => prev.filter((img) => img.id !== id));

    const recompressAll = useCallback(async () => {
        const toRecompress = images.filter((img) => img.status === "done" || img.status === "error");
        if (!toRecompress.length) return;
        for (const imgData of toRecompress) {
            setImages((prev) => prev.map((img) => img.id === imgData.id ? { ...img, status: "compressing" } : img));
            try {
                const result = await compressImage(imgData.file);
                const ext = result.mimeType === "image/png" ? ".png" : result.mimeType === "image/webp" ? ".webp" : ".jpg";
                const baseName = imgData.name.replace(/\.[^/.]+$/, "");
                setImages((prev) =>
                    prev.map((img) =>
                        img.id === imgData.id
                            ? { ...img, status: "done", compressedSize: result.size, compressedUrl: result.dataUrl, compressedBlob: result.blob, compressedName: baseName + "_compressed" + ext, width: result.width, height: result.height }
                            : img
                    )
                );
            } catch {
                setImages((prev) => prev.map((img) => img.id === imgData.id ? { ...img, status: "error" } : img));
            }
        }
    }, [images, compressImage]);

    const totalOriginal = images.reduce((acc, img) => acc + img.originalSize, 0);
    const totalCompressed = images.filter((img) => img.status === "done").reduce((acc, img) => acc + img.compressedSize, 0);
    const totalSaved = totalOriginal - totalCompressed;
    const doneCount = images.filter((img) => img.status === "done").length;
    const qualityLabel = quality >= 80 ? "High" : quality >= 55 ? "Medium" : "Low";
    const qualityColor = quality >= 80 ? "#15803d" : quality >= 55 ? "#b45309" : "#dc2626";
    const qualityBg = quality >= 80 ? "#f0fdf4" : quality >= 55 ? "#fffbeb" : "#fef2f2";
    const qualityBorder = quality >= 80 ? "#86efac" : quality >= 55 ? "#fcd34d" : "#fca5a5";

    return (
        <>
            <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&family=Figtree:wght@400;500;600;700&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        :root {
          --bg: #faf7f2;
          --surface: #ffffff;
          --surface2: #fdf9f5;
          --surface3: #f4ede3;
          --border: #e8ddd0;
          --border2: #d4c2ac;
          --accent: #e8621a;
          --accent-mid: #f97316;
          --accent-dark: #c2410c;
          --accent-light: #fff4ee;
          --green: #15803d;
          --green-bg: #f0fdf4;
          --green-bd: #86efac;
          --red: #dc2626;
          --red-bg: #fef2f2;
          --text: #1c1208;
          --text2: #6b5040;
          --text3: #a08060;
          --font-h: 'Playfair Display', serif;
          --font-b: 'Figtree', sans-serif;
          --r: 18px;
          --rs: 10px;
          --sh: 0 2px 8px rgba(120,60,10,0.08);
          --sh2: 0 6px 24px rgba(120,60,10,0.12);
        }
        .r { min-height:100vh; background:var(--bg); background-image: radial-gradient(ellipse 700px 400px at 90% 0%, rgba(232,98,26,0.07),transparent), radial-gradient(ellipse 400px 300px at 0% 100%,rgba(217,119,6,0.05),transparent); color:var(--text); font-family:var(--font-b); }
        .hd { max-width:1120px; margin:0 auto; padding:36px 28px 0; }
        .logo { display:flex; align-items:center; gap:14px; }
        .logo-icon { width:52px; height:52px; background:linear-gradient(135deg,var(--accent),var(--accent-mid)); border-radius:16px; display:flex; align-items:center; justify-content:center; font-size:24px; box-shadow:0 6px 20px rgba(232,98,26,0.3); flex-shrink:0; }
        .logo-txt { display:flex; flex-direction:column; }
        .title { font-family:var(--font-h); font-size:clamp(26px,5vw,40px); font-weight:800; color:var(--text); line-height:1; }
        .title em { color:var(--accent); font-style:normal; }
        .sub { font-size:13px; color:var(--text3); font-weight:500; margin-top:3px; }
        .stats { display:flex; gap:10px; flex-wrap:wrap; margin-top:20px; }
        .pill { display:flex; align-items:center; gap:8px; background:var(--surface); border:1px solid var(--border); border-radius:30px; padding:8px 16px; font-size:13px; box-shadow:var(--sh); }
        .pill-lbl { color:var(--text3); font-weight:500; }
        .pill-val { color:var(--text); font-weight:700; }
        .layout { max-width:1120px; margin:24px auto 0; padding:0 28px 60px; display:grid; grid-template-columns:290px 1fr; gap:22px; align-items:start; }
        @media(max-width:880px){ .layout { grid-template-columns:1fr; } }
        .sb { display:flex; flex-direction:column; gap:16px; position:sticky; top:20px; }
        .card { background:var(--surface); border:1px solid var(--border); border-radius:var(--r); padding:22px; box-shadow:var(--sh); transition:box-shadow .2s; }
        .card:hover { box-shadow:var(--sh2); }
        .card-hd { font-size:10px; font-weight:700; letter-spacing:2px; text-transform:uppercase; color:var(--text3); margin-bottom:16px; display:flex; align-items:center; gap:8px; }
        .card-hd::before { content:''; display:block; width:16px; height:2px; background:var(--accent); border-radius:1px; }
        .q-row { display:flex; align-items:baseline; justify-content:space-between; margin-bottom:10px; }
        .q-num { font-family:var(--font-h); font-size:52px; font-weight:800; line-height:1; color:var(--accent); }
        .q-badge { font-size:11px; font-weight:700; padding:4px 12px; border-radius:20px; }
        .sl-wrap { position:relative; height:8px; background:var(--surface3); border-radius:4px; margin:6px 0 18px; border:1px solid var(--border); }
        .sl-fill { position:absolute; left:0; top:0; height:100%; background:linear-gradient(90deg,var(--accent-dark),var(--accent),var(--accent-mid)); border-radius:4px; transition:width .1s; }
        .sl { position:absolute; width:100%; height:20px; top:-6px; left:0; opacity:0; cursor:pointer; margin:0; }
        .presets { display:grid; grid-template-columns:repeat(4,1fr); gap:6px; }
        .pre { padding:7px 4px; border-radius:8px; border:1.5px solid var(--border); background:var(--surface2); color:var(--text2); font-family:var(--font-b); font-size:12px; font-weight:600; cursor:pointer; transition:all .15s; text-align:center; }
        .pre:hover { border-color:var(--accent); color:var(--accent); background:var(--accent-light); }
        .pre.on { background:var(--accent); color:#fff; border-color:var(--accent); box-shadow:0 3px 10px rgba(232,98,26,.3); }
        .row { display:flex; gap:10px; margin-bottom:12px; }
        .fld { flex:1; display:flex; flex-direction:column; gap:5px; }
        .lbl { font-size:11px; font-weight:700; color:var(--text3); text-transform:uppercase; letter-spacing:.5px; }
        .inp, .sel { background:var(--surface2); border:1.5px solid var(--border); border-radius:var(--rs); color:var(--text); font-family:var(--font-b); font-size:13px; font-weight:500; padding:9px 12px; width:100%; outline:none; transition:border-color .15s,box-shadow .15s; }
        .inp:focus,.sel:focus { border-color:var(--accent); box-shadow:0 0 0 3px rgba(232,98,26,.1); }
        .sel { appearance:none; background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%23e8621a' stroke-width='1.8' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E"); background-repeat:no-repeat; background-position:right 12px center; padding-right:34px; cursor:pointer; }
        .tog-row { display:flex; align-items:center; justify-content:space-between; padding:10px 0; border-bottom:1px solid var(--border); }
        .tog-row:last-child { border-bottom:none; padding-bottom:0; }
        .tog-lbl { font-size:13px; font-weight:500; color:var(--text2); }
        .tog { position:relative; width:42px; height:24px; flex-shrink:0; }
        .tog input { opacity:0; width:0; height:0; }
        .tog-tr { position:absolute; inset:0; background:var(--surface3); border:1.5px solid var(--border2); border-radius:12px; cursor:pointer; transition:all .2s; }
        .tog-tr::before { content:''; position:absolute; width:17px; height:17px; left:2px; top:2px; background:var(--text3); border-radius:50%; transition:all .2s; }
        .tog input:checked+.tog-tr { background:var(--accent); border-color:var(--accent); }
        .tog input:checked+.tog-tr::before { transform:translateX(18px); background:#fff; }
        .btn { display:flex; align-items:center; justify-content:center; gap:7px; padding:11px 20px; border-radius:var(--rs); font-family:var(--font-b); font-size:13px; font-weight:700; cursor:pointer; transition:all .15s; border:none; width:100%; }
        .btn-p { background:linear-gradient(135deg,var(--accent),var(--accent-mid)); color:#fff; box-shadow:0 4px 16px rgba(232,98,26,.3); }
        .btn-p:hover { transform:translateY(-1px); box-shadow:0 6px 22px rgba(232,98,26,.4); }
        .btn-g { background:var(--surface2); border:1.5px solid var(--border); color:var(--text2); }
        .btn-g:hover { border-color:var(--accent); color:var(--accent); background:var(--accent-light); }
        .btn-gr { background:var(--green-bg); border:1.5px solid var(--green-bd); color:var(--green); }
        .btn-gr:hover { background:#dcfce7; }
        .btn:disabled { opacity:.4; cursor:not-allowed; transform:none!important; }
        .sp-list { display:flex; flex-direction:column; gap:5px; }
        .sp-btn { display:flex; align-items:center; justify-content:space-between; padding:9px 14px; border-radius:8px; border:1.5px solid var(--border); background:var(--surface2); color:var(--text2); font-family:var(--font-b); font-size:12px; font-weight:600; cursor:pointer; transition:all .15s; }
        .sp-btn:hover { border-color:var(--accent); color:var(--accent); background:var(--accent-light); }
        .sp-dim { font-size:11px; color:var(--text3); font-weight:500; }
        .content { display:flex; flex-direction:column; gap:18px; }
        .tabs { display:flex; gap:0; background:var(--surface); border:1.5px solid var(--border); border-radius:var(--r); padding:6px; box-shadow:var(--sh); }
        .tab { flex:1; padding:11px 12px; border-radius:12px; border:none; background:transparent; color:var(--text3); font-family:var(--font-b); font-size:14px; font-weight:600; cursor:pointer; transition:all .2s; display:flex; align-items:center; justify-content:center; gap:7px; }
        .tab.on { background:var(--accent); color:#fff; box-shadow:0 3px 12px rgba(232,98,26,.3); }
        .tab-n { font-size:10px; font-weight:700; padding:2px 8px; border-radius:10px; background:rgba(255,255,255,.25); }
        .tab:not(.on) .tab-n { background:var(--accent-light); color:var(--accent); }
        .drop { border:2.5px dashed var(--border2); border-radius:var(--r); padding:clamp(50px,9vw,90px) 24px; text-align:center; cursor:pointer; transition:all .2s; background:var(--surface); background-image:radial-gradient(ellipse 400px 200px at 50% -10%,rgba(232,98,26,.04),transparent); box-shadow:var(--sh); }
        .drop:hover,.drop.drag { border-color:var(--accent); background:var(--accent-light); box-shadow:0 0 0 4px rgba(232,98,26,.08),var(--sh2); }
        .drop-ico { display:block; font-size:clamp(44px,7vw,64px); margin-bottom:18px; animation:bob 3s ease-in-out infinite; }
        @keyframes bob { 0%,100%{transform:translateY(0) rotate(0)} 33%{transform:translateY(-8px) rotate(-2deg)} 66%{transform:translateY(-4px) rotate(2deg)} }
        .drop-t { font-family:var(--font-h); font-size:clamp(20px,4vw,28px); font-weight:800; color:var(--text); margin-bottom:8px; }
        .drop-s { font-size:14px; color:var(--text3); font-weight:500; margin-bottom:22px; }
        .fmt-tags { display:flex; gap:8px; justify-content:center; flex-wrap:wrap; margin-top:18px; }
        .fmt { background:var(--surface3); border:1px solid var(--border); border-radius:20px; padding:4px 14px; font-size:12px; color:var(--text2); font-weight:600; }
        .summary { background:linear-gradient(135deg,#fff8f3,#fff2e8); border:1.5px solid rgba(232,98,26,.2); border-radius:var(--r); padding:22px 24px; display:flex; justify-content:space-around; align-items:center; gap:16px; flex-wrap:wrap; box-shadow:0 4px 20px rgba(232,98,26,.1); }
        .sum-it { text-align:center; }
        .sum-v { font-family:var(--font-h); font-size:clamp(22px,4vw,32px); font-weight:800; color:var(--accent); line-height:1; }
        .sum-l { font-size:11px; color:var(--text3); font-weight:700; text-transform:uppercase; letter-spacing:.5px; margin-top:4px; }
        .sum-div { width:1px; height:44px; background:rgba(232,98,26,.15); flex-shrink:0; }
        @media(max-width:480px){ .sum-div{display:none} }
        .res-hd { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; }
        .res-lbl { font-size:13px; font-weight:600; color:var(--text3); }
        .res-acts { display:flex; gap:8px; }
        .list { display:flex; flex-direction:column; gap:10px; max-height:520px; overflow-y:auto; padding-right:4px; scrollbar-width:thin; scrollbar-color:var(--border2) transparent; }
        .list::-webkit-scrollbar{width:4px} .list::-webkit-scrollbar-thumb{background:var(--border2);border-radius:2px}
        .img-card { background:var(--surface); border:1.5px solid var(--border); border-radius:14px; overflow:hidden; transition:all .2s; animation:fu .3s ease; box-shadow:var(--sh); }
        @keyframes fu { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        .img-card:hover { border-color:var(--border2); box-shadow:var(--sh2); }
        .img-in { display:flex; gap:14px; padding:14px 16px; align-items:center; }
        @media(max-width:560px){ .img-in{flex-wrap:wrap} }
        .th-box { position:relative; flex-shrink:0; }
        .th { width:70px; height:70px; object-fit:cover; border-radius:10px; display:block; background:var(--surface3); border:1px solid var(--border); }
        .st-dot { position:absolute; bottom:-4px; right:-4px; width:20px; height:20px; border-radius:50%; border:2.5px solid var(--surface); display:flex; align-items:center; justify-content:center; font-size:9px; font-weight:800; color:#fff; }
        .img-info { flex:1; min-width:0; }
        .img-name { font-size:14px; font-weight:700; color:var(--text); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-bottom:6px; }
        .img-meta { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
        .sizes { display:flex; align-items:center; gap:5px; font-size:12px; font-weight:600; }
        .sz-o { color:var(--text3); text-decoration:line-through; }
        .sz-ar { color:var(--border2); }
        .sz-n { color:var(--green); }
        .pct { font-size:11px; font-weight:700; padding:2px 10px; border-radius:20px; background:var(--green-bg); color:var(--green); border:1px solid var(--green-bd); }
        .dim { font-size:11px; color:var(--text3); font-weight:500; background:var(--surface3); padding:2px 8px; border-radius:20px; }
        .cmp-lbl { display:flex; align-items:center; gap:7px; font-size:13px; font-weight:600; color:var(--accent); }
        .spin { width:14px; height:14px; border:2px solid rgba(232,98,26,.2); border-top-color:var(--accent); border-radius:50%; animation:sp .7s linear infinite; flex-shrink:0; }
        @keyframes sp{to{transform:rotate(360deg)}}
        .prog { margin-top:10px; height:3px; background:var(--surface3); border-radius:2px; overflow:hidden; }
        .prog-f { height:100%; background:linear-gradient(90deg,var(--accent-dark),var(--accent-mid)); animation:pp 1.4s ease-in-out infinite; }
        @keyframes pp{0%{width:8%}50%{width:75%}100%{width:8%}}
        .err-lbl { font-size:12px; font-weight:600; color:var(--red); }
        .acts { display:flex; gap:6px; flex-shrink:0; }
        .act-btn { width:36px; height:36px; border-radius:9px; border:1.5px solid var(--border); background:var(--surface2); color:var(--text2); display:flex; align-items:center; justify-content:center; cursor:pointer; transition:all .15s; font-size:15px; }
        .act-btn:hover { border-color:var(--accent); color:var(--accent); background:var(--accent-light); }
        .act-btn.del:hover { border-color:var(--red); color:var(--red); background:var(--red-bg); }
        .empty { text-align:center; padding:70px 24px; color:var(--text3); background:var(--surface); border:1.5px solid var(--border); border-radius:var(--r); box-shadow:var(--sh); }
        .empty-ico { font-size:44px; margin-bottom:14px; display:block; }
        .empty-t { font-size:15px; font-weight:700; color:var(--text2); margin-bottom:6px; }
        .empty-s { font-size:13px; }
        .ft { text-align:center; padding:0 24px 40px; font-size:12px; color:var(--text3); font-weight:500; }
      /* ================= RESPONSIVE IMPROVEMENTS ================= */

/* Tablet */
@media (max-width: 1024px) {
  .layout {
    grid-template-columns: 240px 1fr;
    gap: 16px;
  }

  .hd {
    padding: 28px 20px 0;
  }
}

/* Mobile */
@media (max-width: 880px) {
  .layout {
    grid-template-columns: 1fr;
  }

  .sb {
    position: relative;
    top: 0;
  }

  .content {
    order: 2;
  }

  .sb {
    order: 1;
  }
}

/* Small Mobile */
@media (max-width: 600px) {
  .hd {
    padding: 24px 16px 0;
  }

  .layout {
    padding: 0 16px 50px;
  }

  .logo {
    flex-direction: row;
    align-items: center;
  }

  .logo-icon {
    width: 44px;
    height: 44px;
    font-size: 20px;
  }

  .title {
    font-size: 24px;
  }

  .sub {
    font-size: 12px;
  }

  .stats {
    gap: 8px;
  }

  .pill {
    padding: 6px 12px;
    font-size: 12px;
  }

  .card {
    padding: 16px;
  }

  .row {
    flex-direction: column;
  }

  .presets {
    grid-template-columns: repeat(2, 1fr);
  }

  .sp-list {
    gap: 6px;
  }

  .tabs {
    flex-direction: column;
  }

  .tab {
    font-size: 13px;
    padding: 10px;
  }

  .drop {
    padding: 40px 16px;
  }

  .drop-t {
    font-size: 20px;
  }

  .drop-s {
    font-size: 13px;
  }

  .summary {
    flex-direction: column;
    gap: 12px;
  }

  .sum-it {
    width: 100%;
  }

  .res-hd {
    flex-direction: column;
    align-items: flex-start;
  }

  .res-acts {
    width: 100%;
    justify-content: space-between;
  }

  .list {
    max-height: none;
  }

  .img-in {
    flex-direction: column;
    align-items: flex-start;
  }

  .th {
    width: 100%;
    height: auto;
    max-height: 180px;
  }

  .acts {
    width: 100%;
    justify-content: flex-end;
  }

  .act-btn {
    width: 40px;
    height: 40px;
  }
}

/* Extra small devices */
@media (max-width: 400px) {
  .title {
    font-size: 20px;
  }

  .drop-t {
    font-size: 18px;
  }

  .btn {
    font-size: 12px;
    padding: 10px 14px;
  }

  .q-num {
    font-size: 40px;
  }
}

/* Improve touch experience */
@media (hover: none) {
  .btn:hover,
  .act-btn:hover,
  .pre:hover,
  .sp-btn:hover {
    transform: none;
    box-shadow: none;
  }
}

/* Smooth scrolling on mobile */
.list {
  -webkit-overflow-scrolling: touch;
}

/* Prevent overflow issues */
.img-name {
  word-break: break-word;
}

/* Better button wrapping */
.res-acts button {
  white-space: nowrap;
}

/* Improve input usability */
input, select, button {
  font-size: 16px; /* prevents zoom on iOS */
}

`}</style>

            <div className="r">
                <header className="hd">
                    <div className="logo">
                        <div className="logo-icon">🗜</div>
                        <div className="logo-txt">
                            <h1 className="title">Image<em>Crush</em></h1>
                            <p className="sub">100% private · runs in your browser · nothing uploaded</p>
                        </div>
                    </div>
                    {images.length > 0 && (
                        <div className="stats">
                            <div className="pill"><span>🖼</span><span className="pill-lbl">Files</span><span className="pill-val">{images.length}</span></div>
                            {totalSaved > 0 && <>
                                <div className="pill"><span>📉</span><span className="pill-lbl">Saved</span><span className="pill-val" style={{ color: "var(--green)" }}>{formatBytes(totalSaved)}</span></div>
                                <div className="pill"><span>⚡</span><span className="pill-lbl">Reduced</span><span className="pill-val" style={{ color: "var(--accent)" }}>{compressionRatio(totalOriginal, totalCompressed)}%</span></div>
                            </>}
                        </div>
                    )}
                </header>

                <div className="layout">
                    <aside className="sb">
                        {/* Quality */}
                        <div className="card">
                            <div className="card-hd">Quality</div>
                            <div className="q-row">
                                <span className="q-num">{quality}</span>
                                <span className="q-badge" style={{ background: qualityBg, color: qualityColor, border: `1px solid ${qualityBorder}` }}>{qualityLabel}</span>
                            </div>
                            <div className="sl-wrap">
                                <div className="sl-fill" style={{ width: `${quality}%` }} />
                                <input type="range" className="sl" min="1" max="100" value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
                            </div>
                            <div className="presets">
                                {[{ l: "Low", v: 35 }, { l: "Med", v: 65 }, { l: "High", v: 82 }, { l: "Max", v: 95 }].map((p) => (
                                    <button key={p.v} className={`pre${quality === p.v ? " on" : ""}`} onClick={() => setQuality(p.v)}>{p.l}</button>
                                ))}
                            </div>
                        </div>

                        {/* Dimensions */}
                        <div className="card">
                            <div className="card-hd">Dimensions & Format</div>
                            <div className="row">
                                <div className="fld"><label className="lbl">Max Width (px)</label><input type="number" className="inp" value={maxWidth} min="100" max="10000" onChange={(e) => setMaxWidth(Number(e.target.value))} /></div>
                                <div className="fld"><label className="lbl">Max Height (px)</label><input type="number" className="inp" value={maxHeight} min="100" max="10000" onChange={(e) => setMaxHeight(Number(e.target.value))} /></div>
                            </div>
                            <div className="fld" style={{ marginBottom: 14 }}>
                                <label className="lbl">Output Format</label>
                                <select className="sel" value={outputFormat} onChange={(e) => setOutputFormat(e.target.value)}>
                                    <option value="auto">Auto (keep original)</option>
                                    <option value="jpeg">JPEG</option>
                                    <option value="png">PNG</option>
                                    <option value="webp">WebP</option>
                                </select>
                            </div>
                            <div className="tog-row">
                                <span className="tog-lbl">Maintain aspect ratio</span>
                                <label className="tog"><input type="checkbox" checked={maintainAspectRatio} onChange={(e) => setMaintainAspectRatio(e.target.checked)} /><span className="tog-tr" /></label>
                            </div>
                            <div className="tog-row">
                                <span className="tog-lbl">Strip metadata</span>
                                <label className="tog"><input type="checkbox" checked={stripMetadata} onChange={(e) => setStripMetadata(e.target.checked)} /><span className="tog-tr" /></label>
                            </div>
                        </div>

                        {/* Size Presets */}
                        <div className="card">
                            <div className="card-hd">Size Presets</div>
                            <div className="sp-list">
                                {[{ label: "📱 Mobile", w: 750, h: 1334 }, { label: "🖥 HD", w: 1280, h: 720 }, { label: "🖥 Full HD", w: 1920, h: 1080 }, { label: "📷 4K", w: 3840, h: 2160 }, { label: "🖼 Thumbnail", w: 320, h: 240 }, { label: "📘 Social", w: 1200, h: 630 }].map((p) => (
                                    <button key={p.label} className="sp-btn" onClick={() => { setMaxWidth(p.w); setMaxHeight(p.h); }}>
                                        <span>{p.label}</span><span className="sp-dim">{p.w}×{p.h}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {images.some((i) => i.status === "done") && (
                            <button className="btn btn-p" onClick={recompressAll}>↺ Re-compress with New Settings</button>
                        )}
                    </aside>

                    <div className="content">
                        {/* Tabs */}
                        <div className="tabs">
                            <button className={`tab${activeTab === "upload" ? " on" : ""}`} onClick={() => setActiveTab("upload")}>↑ Upload Images</button>
                            <button className={`tab${activeTab === "results" ? " on" : ""}`} onClick={() => setActiveTab("results")}>
                                Results {images.length > 0 && <span className="tab-n">{images.length}</span>}
                            </button>
                        </div>

                        {/* Upload */}
                        {activeTab === "upload" && (
                            <div ref={dropZoneRef} className={`drop${isDragging ? " drag" : ""}`}
                                onDrop={handleDrop}
                                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                                onDragLeave={(e) => { if (!dropZoneRef.current?.contains(e.relatedTarget)) setIsDragging(false); }}
                                onClick={() => fileInputRef.current?.click()}>
                                <input ref={fileInputRef} type="file" multiple accept="image/*" style={{ display: "none" }} onChange={(e) => processFiles(e.target.files)} />
                                <span className="drop-ico">{isDragging ? "📂" : "🗂️"}</span>
                                <div className="drop-t">{isDragging ? "Release to compress!" : "Drop your images here"}</div>
                                <div className="drop-s">Drag & drop multiple files, or click to browse</div>
                                <button className="btn btn-p" style={{ width: "auto", padding: "13px 36px", margin: "0 auto" }} onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>↑ Choose Files</button>
                                <div className="fmt-tags">
                                    {["JPEG", "PNG", "WebP", "GIF", "BMP", "SVG", "TIFF"].map((f) => <span key={f} className="fmt">{f}</span>)}
                                </div>
                            </div>
                        )}

                        {/* Results */}
                        {activeTab === "results" && (
                            <>
                                {images.length === 0 ? (
                                    <div className="empty">
                                        <span className="empty-ico">🖼️</span>
                                        <div className="empty-t">No images yet</div>
                                        <div className="empty-s">Upload images from the Upload tab to get started</div>
                                    </div>
                                ) : (
                                    <>
                                        {doneCount > 0 && (
                                            <div className="summary">
                                                <div className="sum-it"><div className="sum-v">{formatBytes(totalOriginal)}</div><div className="sum-l">Original</div></div>
                                                <div className="sum-div" />
                                                <div className="sum-it"><div className="sum-v" style={{ color: "var(--green)" }}>{formatBytes(totalCompressed)}</div><div className="sum-l">Compressed</div></div>
                                                <div className="sum-div" />
                                                <div className="sum-it"><div className="sum-v">{compressionRatio(totalOriginal, totalCompressed)}%</div><div className="sum-l">Reduced</div></div>
                                                <div className="sum-div" />
                                                <div className="sum-it"><div className="sum-v" style={{ color: "var(--green)" }}>{formatBytes(totalSaved)}</div><div className="sum-l">Saved</div></div>
                                            </div>
                                        )}
                                        <div className="res-hd">
                                            <span className="res-lbl">{doneCount}/{images.length} compressed</span>
                                            <div className="res-acts">
                                                <button className="btn btn-g" style={{ width: "auto", padding: "9px 16px" }} onClick={() => { setImages([]); setActiveTab("upload"); }}>✕ Clear All</button>
                                                {doneCount > 0 && <button className="btn btn-gr" style={{ width: "auto", padding: "9px 16px" }} onClick={downloadAll}>↓ Download All ({doneCount})</button>}
                                            </div>
                                        </div>
                                        <div className="list">
                                            {images.map((img) => (
                                                <div key={img.id} className="img-card">
                                                    <div className="img-in">
                                                        <div className="th-box">
                                                            <img src={img.compressedUrl || img.originalUrl} alt={img.name} className="th" />
                                                            <div className="st-dot" style={{ background: img.status === "done" ? "var(--green)" : img.status === "error" ? "var(--red)" : "var(--accent)" }}>
                                                                {img.status === "done" ? "✓" : img.status === "error" ? "✕" : "·"}
                                                            </div>
                                                        </div>
                                                        <div className="img-info">
                                                            <div className="img-name">{img.name}</div>
                                                            <div className="img-meta">
                                                                {img.status === "compressing" && <div className="cmp-lbl"><div className="spin" />Compressing…</div>}
                                                                {img.status === "done" && <>
                                                                    <div className="sizes"><span className="sz-o">{formatBytes(img.originalSize)}</span><span className="sz-ar">→</span><span className="sz-n">{formatBytes(img.compressedSize)}</span></div>
                                                                    <span className="pct">−{compressionRatio(img.originalSize, img.compressedSize)}%</span>
                                                                    {img.width && <span className="dim">{img.width}×{img.height}px</span>}
                                                                </>}
                                                                {img.status === "error" && <span className="err-lbl">⚠ Compression failed</span>}
                                                            </div>
                                                            {img.status === "compressing" && <div className="prog"><div className="prog-f" /></div>}
                                                        </div>
                                                        <div className="acts">
                                                            {img.status === "done" && <button className="act-btn" title="Download" onClick={() => downloadImage(img)}>↓</button>}
                                                            <button className="act-btn del" title="Remove" onClick={() => removeImage(img.id)}>✕</button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </>
                        )}
                    </div>
                </div>
                <footer className="ft">All compression happens locally in your browser — your images are never uploaded anywhere.</footer>
            </div>
        </>
    );
};

export default ImageCompressor;