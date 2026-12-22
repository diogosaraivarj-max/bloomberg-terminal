"use client";

import { useEffect, useRef } from "react";

interface SparklineProps {
  data1?: number[];
  data2?: number[];
  width?: number;
  height?: number;
  color1?: string;
  color2?: string;
}

export function Sparkline({
  data1 = [],
  data2 = [],
  width = 80,
  height = 20,
  color1 = "#666666",
  color2 = "#4CAF50",
}: SparklineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set proper scaling for retina displays
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Set canvas size in CSS pixels
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    // Both halves share one scale, so the two periods can be compared
    const allValues = [...data1, ...data2];
    const yMin = Math.min(...allValues);
    const yRange = Math.max(...allValues) - yMin || 1;

    const drawSparkline = (data: number[], startX: number, endX: number, color: string) => {
      if (data.length < 2) return;

      const xScale = (endX - startX) / (data.length - 1);

      // Scale to leave some padding
      const padding = height * 0.1;
      const yScale = (height - 2 * padding) / yRange;

      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;

      data.forEach((value, i) => {
        const x = startX + i * xScale;
        const y = height - padding - (value - yMin) * yScale;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });

      ctx.stroke();
    };

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw first sparkline (gray)
    drawSparkline(data1, 0, width / 2, color1);

    // Draw second sparkline (colored), over the full width if it is alone
    drawSparkline(data2, data1.length > 0 ? width / 2 : 0, width, color2);
  }, [data1, data2, width, height, color1, color2]);

  return <canvas ref={canvasRef} width={width} height={height} className="inline-block" />;
}
