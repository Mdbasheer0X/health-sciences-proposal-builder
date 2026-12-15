const departmentPrompts = {
  "Human Anatomy": ["Surface and gross anatomy", "Tissue organization", "Organ relationships", "Structural variations"],
  "Human Physiology": ["Normal physiological processes", "Homeostatic mechanisms", "System interactions", "Physiological measurements"],
  "Biochemistry": ["Core biomolecules", "Metabolic pathways", "Enzyme function", "Diagnostic relevance"],
  "Nursing Science": ["Assessment priorities", "Care planning", "Safety and infection prevention", "Patient education"],
  "Radiography": ["Imaging principles", "Radiation safety", "Positioning concepts", "Image quality"],
  "Medical Laboratory Science": ["Specimen handling", "Laboratory principles", "Quality control", "Biosafety"],
};

const elements = {
  department: document.querySelector("#department"),
  topic: document.querySelector("#topic"),
  slideCount: document.querySelector("#slideCount"),
  audience: document.querySelector("#audience"),
  generate: document.querySelector("#generate"),
  download: document.querySelector("#download"),
  preview: document.querySelector("#preview"),
  title: document.querySelector("#presentationTitle"),
  slideNumber: document.querySelector("#slideNumber"),
  message: document.querySelector("#message"),
  reviewStatus: document.querySelector("#reviewStatus"),
  sourceText: document.querySelector("#sourceText"),
};

let generatedSlides = [];
let researchSources = [];
let researchSummary = "";

async function researchTopic(topic, department) {
  elements.message.textContent = "Researching approved public references...";
  elements.generate.disabled = true;

  const query = encodeURIComponent(`${topic} ${department}`);
  const sources = [];
  let summary = "";

  try {
    const wikiSearchResponse = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${query}&format=json&origin=*`,
    );
    if (wikiSearchResponse.ok) {
      const wikiSearch = await wikiSearchResponse.json();
      const matches = wikiSearch.query?.search?.slice(0, 3) || [];

      for (const match of matches) {
        const title = encodeURIComponent(match.title);
        const extractResponse = await fetch(
          `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=1&titles=${title}&format=json&origin=*`,
        );
        if (!extractResponse.ok) continue;
        const extractData = await extractResponse.json();
        const page = Object.values(extractData.query?.pages || {})[0];
        if (!page?.extract) continue;

        const sentences = page.extract.match(/[^.!?]+[.!?]+/g) || [page.extract];
        const cleanExtract = sentences.slice(0, 2).join(" ").trim();
        if (!summary) summary = cleanExtract;
        sources.push({
          title: page.title,
          author: "Wikipedia contributors",
          year: "Updated continuously",
          url: `https://en.wikipedia.org/wiki/${title}`,
          type: "Reference",
        });
      }
    }
  } catch {
    elements.message.textContent = "Reference search unavailable. Preparing a structured review outline.";
  }

  try {
    const crossrefResponse = await fetch(
      `https://api.crossref.org/works?query=${query}&rows=3&mailto=education@example.com`,
    );
    if (crossrefResponse.ok) {
      const crossrefData = await crossrefResponse.json();
      for (const work of crossrefData.message?.items || []) {
        if (!work.title?.[0]) continue;
        const year =
          work.published?.["date-parts"]?.[0]?.[0] ||
          work.created?.["date-time"]?.slice(0, 4) ||
          "Year unavailable";
        sources.push({
          title: work.title[0],
          author: work.author?.[0]?.family || work.publisher || "Author unavailable",
          year,
          url: work.DOI ? `https://doi.org/${work.DOI}` : work.URL,
          type: "Academic",
        });
      }
    }
  } catch {
    // Continue with available Wikipedia references.
  }

  elements.generate.disabled = false;
  return { summary, sources: sources.slice(0, 6) };
}

function buildSlides(research) {
  const topic = elements.topic.value.trim();
  const department = elements.department.value;
  const audience = elements.audience.value;
  const count = Number(elements.slideCount.value);
  const prompts = departmentPrompts[department];
  const sources = research.sources;

  if (!topic) {
    elements.message.textContent = "Enter a topic before generating the presentation.";
    elements.topic.focus();
    return null;
  }

  const slides = [
    { title: topic, bullets: [department, `${audience} presentation`, "Research and review required"], label: "Title" },
    { title: "Learning objectives", bullets: [`Define core concepts related to ${topic}`, `Explain key ${department.toLowerCase()} principles`, "Apply the topic to a relevant example"], label: "Objectives" },
    { title: `Introduction to ${topic}`, bullets: ["Provide a clear definition", "Explain why the topic is important", "Introduce terminology used in this course"], label: "Introduction" },
  ];

  if (research.summary) {
    slides.push({
      title: `Researched overview: ${topic}`,
      bullets: [
        research.summary.slice(0, 260),
        "Confirm terminology using an approved course textbook",
        "Lecturer or subject-expert review required",
      ],
      label: "Research",
    });
  }

  prompts.forEach((prompt) => {
    if (slides.length >= count - 2) return;
    slides.push({
      title: prompt,
      bullets: [
        `Review ${prompt.toLowerCase()} in relation to ${topic}`,
        `Include one approved course example for ${audience.toLowerCase()} level`,
        "Verify details with approved textbooks",
      ],
      label: "Core concept",
    });
  });

  while (slides.length < count - 2) {
    slides.push({
      title: `Further analysis: ${topic}`,
      bullets: ["Compare principal concepts", "Identify relevant relationships", "Record source evidence"],
      label: "Analysis",
    });
  }

  if (sources.length) {
    const evidence = sources.slice(0, 3).map((source) => {
      const author = source.author && source.author !== "Author unavailable"
        ? source.author
        : "Source";
      return `${author}, ${source.year} — ${source.title}`;
    });
    slides.splice(Math.max(3, slides.length - 2), 0, {
      title: "Evidence found",
      bullets: evidence,
      label: "Sources",
    });
  }

  slides.push(
    { title: "Summary", bullets: [`Review the main principles of ${topic}`, "Identify key relationships", "Describe points requiring further review"], label: "Conclusion" },
    { title: "References and review", bullets: ["Approved course textbooks", "Lecturer-approved academic sources", "Clinical or laboratory claims require expert verification"], label: "Sources" }
  );

  return slides.slice(0, count);
}

function escapeHtml(value) {
  const node = document.createElement("div");
  node.textContent = value;
  return node.innerHTML;
}

function renderPreview(slides) {
  elements.preview.classList.remove("empty");
  elements.preview.innerHTML = slides.map((slide, index) => `
    <article class="slide-card">
      <span class="number">SLIDE ${String(index + 1).padStart(2, "0")}</span>
      <h3>${escapeHtml(slide.title)}</h3>
      <ul>${slide.bullets.map((bullet) => `<li>${escapeHtml(bullet)}</li>`).join("")}</ul>
      <span class="tag">${escapeHtml(slide.label)}</span>
    </article>
  `).join("");
}

async function generate() {
  const topic = elements.topic.value.trim();
  if (!topic) {
    elements.message.textContent = "Enter a topic before generating the presentation.";
    elements.topic.focus();
    return;
  }

  const research = await researchTopic(topic, elements.department.value);
  const slides = buildSlides(research);
  if (!slides) return;
  generatedSlides = slides;
  researchSources = research.sources;
  researchSummary = research.summary;
  elements.title.textContent = `${elements.topic.value.trim()} — ${elements.department.value}`;
  elements.slideNumber.textContent = `${slides.length} slides`;
  elements.reviewStatus.textContent = "Lecturer review required";
  elements.sourceText.textContent = researchSources.length
    ? researchSources.map((source) => `${source.author}, ${source.year}: ${source.title}`).join(" | ")
    : "No public research source was found. Add an approved textbook or lecturer-approved source.";
  elements.message.textContent = researchSources.length
    ? `Researched from ${researchSources.length} public references. Review all content before presenting.`
    : "Outline generated. No public source was found.";
  elements.download.disabled = false;
  renderPreview(slides);
}

async function downloadPowerPoint() {
  if (!generatedSlides.length) return;
  if (!window.PptxGenJS) {
    elements.message.textContent = "PowerPoint library could not load.";
    return;
  }

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Health Sciences Research Studio";
  pptx.subject = elements.department.value;
  pptx.title = elements.topic.value.trim();

  generatedSlides.forEach((slideData, index) => {
    const slide = pptx.addSlide();
    slide.background = { color: "FFFFFF" };
    slide.addShape(pptx.ShapeType.rect, {
      x: 0, y: 0, w: 0.16, h: 7.5,
      fill: { color: "2563EB" }, line: { color: "2563EB" },
    });

    slide.addText(`SLIDE ${String(index + 1).padStart(2, "0")}  |  ${slideData.label.toUpperCase()}`, {
      x: 0.65, y: 0.42, w: 11.8, h: 0.28,
      fontFace: "Segoe UI", fontSize: 10, bold: true, color: "2563EB", charSpacing: 1,
    });
    slide.addText(slideData.title, {
      x: 0.65, y: 0.86, w: 11.8, h: 0.72,
      fontFace: "Segoe UI", fontSize: 28, bold: true, color: "102A43",
    });
    slide.addText(
      slideData.bullets.map((bullet) => ({ text: bullet, options: { bullet: true } })),
      { x: 0.78, y: 1.85, w: 11.2, h: 4.3, fontFace: "Segoe UI", fontSize: 16, color: "1E293B", breakLine: true, paraSpaceAfterPt: 16 }
    );
    slide.addNotes("Presentation aid only. Verify all medical, clinical, laboratory and regulatory content against approved course resources before use.");
  });

  if (researchSources.length) {
    const referencesSlide = pptx.addSlide();
    referencesSlide.background = { color: "FFFFFF" };
    referencesSlide.addText("Public research sources", {
      x: 0.65, y: 0.65, w: 11.8, h: 0.7,
      fontFace: "Segoe UI", fontSize: 26, bold: true, color: "102A43",
    });
    referencesSlide.addText(
      researchSources.map((source) => ({
        text: `${source.author}, ${source.year}. ${source.title}. ${source.url}`,
        options: { bullet: true },
      })),
      {
        x: 0.78, y: 1.55, w: 11.2, h: 4.9,
        fontFace: "Segoe UI", fontSize: 12, color: "1E293B",
        breakLine: true, paraSpaceAfterPt: 12,
      },
    );
  }

  await pptx.writeFile({
    fileName: `${elements.topic.value.trim().replace(/[^a-z0-9]+/gi, "-")}-slides.pptx`,
  });
  elements.message.textContent = "PowerPoint downloaded.";
}

elements.generate.addEventListener("click", generate);
elements.download.addEventListener("click", downloadPowerPoint);
