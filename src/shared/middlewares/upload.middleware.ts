import multer from "multer";
import path from "path";
import fs from "fs";
import sharp from "sharp";
import { AppError } from "./error.middleware";

export const uploadsDir = path.resolve(__dirname, "..", "..", "..", "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // máx. 5MB por foto
    files: 10,                 // máx. 10 fotos por envio
  },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError("Formato inválido. Envie apenas JPG, PNG ou WEBP.", 400));
    }
  },
});

export interface ProcessedImage {
  url: string;      // WebP até 1200px (modal / página do produto)
  avifUrl: string;  // AVIF até 1200px (mais leve para navegadores modernos)
  thumbUrl: string; // WebP 400x400px (cards da vitrine / listagem ADM)
}

/**
 * Converte cada imagem enviada em 3 versões otimizadas:
 * - full WebP: até 1200px (qualidade 82)
 * - full AVIF: até 1200px (qualidade 65)
 * - thumb WebP: 400x400px (qualidade 75)
 */
export async function processProductImages(
  files: Express.Multer.File[]
): Promise<ProcessedImage[]> {
  return Promise.all(
    files.map(async (file) => {
      const baseName = `dup-${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const fullWebp = `${baseName}.webp`;
      const fullAvif = `${baseName}.avif`;
      const thumbWebp = `${baseName}-thumb.webp`;

      await Promise.all([
        sharp(file.buffer)
          .rotate() // respeita orientação EXIF do celular
          .resize({ width: 1200, withoutEnlargement: true })
          .webp({ quality: 82 })
          .toFile(path.join(uploadsDir, fullWebp)),

        sharp(file.buffer)
          .rotate()
          .resize({ width: 1200, withoutEnlargement: true })
          .avif({ quality: 65 })
          .toFile(path.join(uploadsDir, fullAvif)),

        sharp(file.buffer)
          .rotate()
          .resize(400, 400, { fit: "cover" })
          .webp({ quality: 75 })
          .toFile(path.join(uploadsDir, thumbWebp)),
      ]);

      return {
        url: `/uploads/${fullWebp}`,
        avifUrl: `/uploads/${fullAvif}`,
        thumbUrl: `/uploads/${thumbWebp}`,
      };
    })
  );
}