import { ArrowLeft, ArrowUpRight } from "lucide-react";

export const metadata = { title: "Agent skill & texture API — Spritefield" };

export default function AgentsPage() {
  return <main className="agent-docs">
    <a className="back-to-canvas" href="/"><ArrowLeft size={16}/> Back to the canvas</a>
    <span className="eyebrow">SPRITEFIELD FOR AGENTS</span>
    <h1>Find textures.<br/>Get the original files.</h1>
    <p className="docs-intro">Search the catalog from your agent, check the license, and bring the right texture into your project.</p>
    <div className="docs-downloads"><a className="primary-link" href="/skills/spritefield-textures/SKILL.md" download>Download the agent skill <ArrowUpRight size={18}/></a><a className="secondary-link" href="/openapi.json">OpenAPI schema <ArrowUpRight size={18}/></a></div>
    <section><h2>Use the skill</h2><p>Save the skill as <code>spritefield-textures/SKILL.md</code> in your agent’s skills directory. In Codex, invoke <code>$spritefield-textures</code> and describe what you need.</p><blockquote>Find a worn wooden floor for my game and give me the 1k base-color, roughness, and OpenGL normal maps.</blockquote><p>In a browser with WebMCP support, the canvas exposes <code>find_textures</code>, <code>get_texture_maps</code>, and <code>search_assets</code>.</p></section>
    <section><h2>1. Find textures</h2><pre><code>GET /api/textures?q=weathered%20wood&amp;limit=12</code></pre><p>Returns ranked matches with ids, creators, previews, licenses, and source links. Search understands related terms and common typos. If nothing matches, <code>search.mode</code> is <code>discovery</code> and the API returns browsing suggestions.</p><p>Use <code>limit</code> from 1–50 (default 20). Pass <code>nextCursor</code> as <code>cursor</code>, keeping the same query, until it is null.</p></section>
    <section><h2>2. Resolve the original files</h2><pre><code>GET /api/textures/polyhaven-wooden_floor_02{`\n    ?resolution=1k&format=jpg`}</code></pre><p>Poly Haven results include base color, normal maps, roughness, and other available PBR channels. Each file includes its actual format, resolution, size, and original URL. Other providers return an original image or texture-set archive.</p><p>Resolution options: <code>1k</code>, <code>2k</code>, <code>4k</code>, <code>8k</code>, <code>16k</code>. Preferred formats: <code>jpg</code>, <code>png</code>, <code>exr</code>. Maps can fall back to another format; the response tells you which.</p></section>
    <section><h2>Access and licenses</h2><p>The API follows the site’s access settings. On a private site, use an authorized browser session and its agent tools. An unauthenticated HTTP client may receive a sign-in page; there is no separate application API key.</p><p>Every result includes its own license. Some assets require attribution. A preview shows the asset, while the detail endpoint provides original files. Availability depends on the original host.</p></section>
    <section><h2>Errors</h2><p><code>400</code> Invalid parameters or cursor. <code>404</code> Unknown texture. <code>422</code> Resolution unavailable. <code>502</code> Provider unavailable. <code>503</code> Catalog unavailable. Retry transient failures after the returned <code>Retry-After</code> interval.</p></section>
  </main>;
}
