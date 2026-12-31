import { useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Ruler, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import "./try-on.css";

const tones = [
  { id: "light", label: "Light", color: "#f1d2b5" },
  { id: "medium", label: "Medium", color: "#d5a582" },
  { id: "tan", label: "Tan", color: "#ac7655" },
  { id: "deep", label: "Deep", color: "#704832" },
];

export function TryOnSection({ productId: _productId, color: _color }: { productId: string; color: string }) {
  const [unit, setUnit] = useState<"cm" | "ft">("cm");
  const [heightCm, setHeightCm] = useState("170");
  const [feet, setFeet] = useState("5");
  const [inches, setInches] = useState("7");
  const [weight, setWeight] = useState("65");
  const [tone, setTone] = useState("medium");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  function saveMeasurements(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const height = unit === "cm" ? Number(heightCm) : (Number(feet) * 12 + Number(inches)) * 2.54;
    const kg = Number(weight);
    if (!Number.isFinite(height) || height < 50 || height > 250 || !Number.isFinite(kg) || kg < 20 || kg > 350) {
      setError("Enter a height from 50–250 cm and a weight from 20–350 kg.");
      return;
    }
    setError(""); setSaved(true);
  }
  return <div className="try-on-block">
    <Dialog.Root>
      <Dialog.Trigger asChild><Button variant="outline" className="try-on-trigger"><Sparkles size={16} /> Virtual try-on <span className="beta-pill">Coming soon</span></Button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="try-on-overlay" />
        <Dialog.Content className="try-on-drawer" aria-describedby="try-on-description">
          <div className="try-on-drawer-heading"><div><span className="page-kicker">Fitora virtual studio</span><Dialog.Title>Find your fit.</Dialog.Title><Dialog.Description id="try-on-description">Preview your sizing preferences for this style. Measurements stay on this device.</Dialog.Description></div><Dialog.Close className="try-on-close" aria-label="Close virtual try-on"><X size={20} /></Dialog.Close></div>
          <form onSubmit={saveMeasurements} noValidate>
            <div className="try-on-form-heading"><Ruler size={17} /><strong>Your measurements</strong></div>
            <fieldset className="height-field"><legend>Height</legend><div className="unit-toggle" role="group" aria-label="Height unit">
              <button type="button" aria-pressed={unit === "cm"} onClick={() => setUnit("cm")}>cm</button><button type="button" aria-pressed={unit === "ft"} onClick={() => setUnit("ft")}>ft / in</button>
            </div>
            {unit === "cm" ? <label className="try-on-field">Height in centimeters<Input type="number" min="50" max="250" value={heightCm} onChange={event => setHeightCm(event.target.value)} /></label> : <div className="feet-fields"><label className="try-on-field">Feet<Input type="number" min="1" max="8" value={feet} onChange={event => setFeet(event.target.value)} /></label><label className="try-on-field">Inches<Input type="number" min="0" max="11" value={inches} onChange={event => setInches(event.target.value)} /></label></div>}</fieldset>
            <label className="try-on-field">Weight (kg)<Input type="number" min="20" max="350" value={weight} onChange={event => setWeight(event.target.value)} /></label>
            <fieldset className="tone-field"><legend>Skin tone</legend><div className="tone-swatches">{tones.map(item => <button type="button" key={item.id} className="tone-swatch" aria-pressed={tone === item.id} aria-label={item.label} onClick={() => setTone(item.id)}><i style={{ backgroundColor: item.color }} /><span>{item.label}</span></button>)}</div></fieldset>
            {error && <p className="detail-error" role="alert">{error}</p>}
            <Button type="submit" className="try-on-save">Save fit preferences</Button>
          </form>
          <div className="try-on-coming-soon" role="status"><Sparkles size={19} /><div><strong>3D Try-On Coming Soon</strong><p>{saved ? "Your preferences are saved on this device. We’ll be ready to bring your look to life soon." : "Our virtual fitting room is in the works. Save your preferences and check back for your personalized preview."}</p></div></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </div>;
}
