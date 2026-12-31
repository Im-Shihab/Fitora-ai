import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Check, Moon, PackageOpen, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { useTheme } from "@/stores/theme";
import { BrandMark, EditorialArt } from "./brand-art";
import "./styleguide.css";

const sections = [
  { id: "foundations", label: "Foundations" },
  { id: "buttons", label: "Buttons" },
  { id: "forms", label: "Form controls" },
  { id: "surfaces", label: "Surfaces" },
  { id: "feedback", label: "Feedback" },
];
const colors = [
  { name: "Ink", value: "#211F1E", color: "#211f1e" },
  { name: "Plum", value: "#512442", color: "#512442" },
  { name: "Acid", value: "#D5EE69", color: "#d5ee69" },
  { name: "Canvas", value: "#F5F2EB", color: "#f5f2eb" },
  { name: "Stone", value: "#D5D0C5", color: "#d5d0c5" },
];

function SectionHeading({ number, title, description }: { number: string; title: string; description: string }) {
  return <div className="section-heading">
    <div className="section-number">{number} <span /></div>
    <h2>{title}</h2>
    <p>{description}</p>
  </div>;
}

function ToteIllustration() {
  return <svg viewBox="0 0 200 124" className="tote-art" aria-hidden="true">
    <path d="M63 44c0-39 17-40 28-40s28 1 28 40M73 44c0-30 11-32 18-32s18 2 18 32" fill="none" stroke="#412238" strokeWidth="5" />
    <path d="M48 40h87l10 70c-29 8-76 8-105 0Z" fill="#512442" stroke="#32162a" strokeWidth="2" />
    <path d="M54 47h75l7 55c-23 6-60 6-83 0Z" fill="none" stroke="#ac7d9e" strokeWidth="1" strokeDasharray="2 3" />
    <path d="M79 70h25l-4 5H88l-2 4h13l-4 5H83l-3 8h-9Z" fill="#d5ee69" />
  </svg>;
}

export function StyleguidePage() {
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const [active, setActive] = useState("foundations");
  const [name, setName] = useState("");
  const [size, setSize] = useState("M");
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id);
    }, { rootMargin: "-15% 0px -65% 0px" });
    sections.forEach(({ id }) => { const el = document.getElementById(id); if (el) observer.observe(el); });
    return () => observer.disconnect();
  }, []);
  async function copyColor(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: "Color copied", description: value });
    } catch {
      toast({ title: "Color value", description: value + " · Copy is unavailable in this browser." });
    }
  }
  function demo(label: string) { toast({ title: label, description: "Component interaction is working." }); }
  return <div className="guide-shell">
    <header className="guide-header">
      <a className="brand-lockup" href="/styleguide" aria-label="Fitora styleguide home"><img src="/fitora-logo.png" alt="Fitora" /></a>
      <span className="header-divider" />
      <span className="header-label">Design library</span>
      <div className="theme-switch" aria-label="Color theme">
        <button onClick={() => setTheme("light")} aria-label="Light theme" aria-pressed={theme === "light"}><Sun size={16} /><span>Light</span></button>
        <button onClick={() => setTheme("dark")} aria-label="Dark theme" aria-pressed={theme === "dark"}><Moon size={16} /><span>Dark</span></button>
      </div>
    </header>
    <div className="guide-layout">
      <aside className="guide-sidebar">
        <div className="sidebar-caption">Library index</div>
        <nav aria-label="Styleguide sections" className="section-nav">
          {sections.map((section, index) => <a key={section.id} href={"#" + section.id} aria-current={active === section.id ? "location" : undefined} onClick={() => setActive(section.id)}>
            <span className="nav-number">0{index + 1}</span><span>{section.label}</span><ArrowUpRight className="nav-arrow" size={15} />
          </a>)}
        </nav>
        <div className="sidebar-note">
          <BrandMark />
          <div><strong>Fitora system</strong><span>Foundation / v1.0</span></div>
        </div>
      </aside>
      <main className="guide-main">
        <div className="hero">
          <EditorialArt />
          <div className="hero-content">
            <div className="hero-eyebrow"><span /> FITORA / DESIGN LIBRARY</div>
            <h1>Design <em>system.</em></h1>
            <p>A visual language for confident fashion commerce.</p>
          </div>
          <div className="hero-index">SYSTEM / 001</div>
        </div>
        <section id="foundations" className="guide-section">
          <SectionHeading number="01" title="Foundations" description="The core tokens that define Fitora’s visual identity." />
          <div className="subheading"><h3>Color palette</h3><span>Click a swatch to copy</span></div>
          <div className="swatch-grid">
            {colors.map((item) => <button key={item.name} className="swatch" onClick={() => void copyColor(item.value)} aria-label={`Copy ${item.name} color ${item.value}`}>
              <span className="swatch-color" style={{ background: item.color }} />
              <span className="swatch-info"><strong>{item.name}</strong><code>{item.value}</code></span>
            </button>)}
          </div>
          <div className="token-grid">
            <div className="token-panel">
              <div className="subheading"><h3>Typography</h3><span>02 families</span></div>
              <div className="type-sample"><span className="type-sans">Aa</span><div><strong>Arial</strong><small>Interface / Sans serif</small></div></div>
              <div className="type-sample"><span className="type-serif">Aa</span><div><strong>Georgia</strong><small>Editorial / Serif italic</small></div></div>
            </div>
            <div className="token-panel">
              <div className="subheading"><h3>Spacing & radius</h3><span>Tokens</span></div>
              <div className="spacing-row">{[4,8,12,16,24,32].map(n => <div key={n}><i style={{width:n, height:n}} /><small>{n}</small></div>)}</div>
              <div className="radius-row">{[4,8,16].map(n => <div key={n}><i style={{borderRadius:n}} /><small>{n}px</small></div>)}</div>
            </div>
          </div>
        </section>
        <section id="buttons" className="guide-section">
          <SectionHeading number="02" title="Buttons" description="Actions with a clear hierarchy and generous touch targets." />
          <div className="demo-panel">
            <div className="subheading"><h3>Variants</h3></div>
            <div className="demo-row">
              <Button onClick={() => demo("Primary action")}>Primary <ArrowUpRight size={16} /></Button>
              <Button variant="secondary" onClick={() => demo("Secondary action")}>Secondary</Button>
              <Button variant="outline" onClick={() => demo("Outline action")}>Outline</Button>
              <Button variant="ghost" onClick={() => demo("Ghost action")}>Ghost</Button>
              <Button variant="danger" onClick={() => demo("Danger action")}>Danger</Button>
            </div>
            <div className="subheading mt-6"><h3>Sizes</h3></div>
            <div className="demo-row items-center"><Button size="sm" onClick={() => demo("Small button")}>Small</Button><Button onClick={() => demo("Medium button")}>Medium</Button><Button size="lg" onClick={() => demo("Large button")}>Large</Button><Button disabled>Disabled</Button></div>
          </div>
        </section>
        <section id="forms" className="guide-section">
          <SectionHeading number="03" title="Form controls" description="Focused, readable fields for shopping and management." />
          <div className="demo-panel form-grid">
            <div><label htmlFor="sample-name">Customer name</label><Input id="sample-name" placeholder="Enter your name" value={name} onChange={e => setName(e.target.value)} /></div>
            <div><label htmlFor="sample-size">Size</label><Select id="sample-size" value={size} onValueChange={setSize} options={["XS","S","M","L","XL"].map(s => ({value:s,label:s}))} /></div>
          </div>
        </section>
        <section id="surfaces" className="guide-section">
          <SectionHeading number="04" title="Surfaces" description="Cards, badges and dialogs organize content and actions." />
          <div className="surface-grid">
            <Card className="overflow-hidden">
              <div className="product-art"><ToteIllustration /></div>
              <CardHeader><Badge variant="accent">New arrival</Badge><h3 className="text-lg font-bold">Studio tote</h3></CardHeader>
              <CardContent className="text-sm text-muted">৳ 1,490</CardContent>
            </Card>
            <div className="demo-panel">
              <div className="subheading"><h3>Badges</h3></div>
              <div className="demo-row"><Badge>Brand</Badge><Badge variant="accent">New</Badge><Badge variant="outline">Outline</Badge><Badge variant="neutral">Neutral</Badge></div>
              <div className="subheading mt-6"><h3>Modal</h3></div>
              <Modal trigger={<Button variant="outline">Open modal <ArrowUpRight size={15} /></Button>} title="Product preview" description="A reusable dialog for focused tasks.">
                <p className="text-sm text-muted">Press Escape or use the close button to dismiss this dialog.</p>
              </Modal>
            </div>
          </div>
        </section>
        <section id="feedback" className="guide-section">
          <SectionHeading number="05" title="Feedback" description="Clear feedback for loading, empty and completed states." />
          <div className="demo-panel">
            <div className="subheading"><h3>Toast</h3></div>
            <Button variant="outline" onClick={() => toast({title:"Saved successfully", description:"Your changes have been saved."})}><Check size={16} /> Show toast</Button>
            <div className="subheading mt-6"><h3>Skeleton</h3></div>
            <div className="flex items-center gap-3"><Skeleton className="h-14 w-14" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/2" /></div></div>
            <div className="subheading mt-6"><h3>Empty state</h3></div>
            <EmptyState icon={<PackageOpen size={28} />} title="Nothing here yet" description="Your saved items will appear here." action={<Button size="sm" variant="outline" onClick={() => demo("Browse action")}>Explore items <ArrowDownRight size={14} /></Button>} />
          </div>
        </section>
        <footer className="guide-footer"><span>FITORA / DESIGN LIBRARY</span><a href="#">Back to top ↑</a></footer>
      </main>
    </div>
  </div>;
}

