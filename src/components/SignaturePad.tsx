import { useRef, useState } from "react";

type Props = {
  onSave: (dataUrl: string | null) => void;
};

export default function SignaturePad({ onSave }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [hasSigned, setHasSigned] = useState(false);

  const startDrawing = () => {
    drawing.current = true;
  };

  const stopDrawing = () => {
    drawing.current = false;
    if (canvasRef.current) {
      onSave(canvasRef.current.toDataURL("image/png"));
    }
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;

    const rect = canvasRef.current!.getBoundingClientRect();
    ctx.lineTo(
      e.clientX - rect.left,
      e.clientY - rect.top
    );
    ctx.stroke();
    setHasSigned(true);
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    ctx?.clearRect(0, 0, canvas!.width, canvas!.height);
    setHasSigned(false);
    onSave(null);
  };

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={400}
        height={150}
        className="border mb-2"
        onMouseDown={startDrawing}
        onMouseUp={stopDrawing}
        onMouseMove={draw}
      />
      <button
        onClick={clear}
        className="text-sm text-red-600"
      >
        Clear Signature
      </button>
    </div>
  );
}