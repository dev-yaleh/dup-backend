import multer from "multer";
import sharp from "sharp";
import { AppError } from "./error.middleware";
import { storageService } from "../services/storage.service";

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
 * Converte cada imagem enviada em 3 versões otimizadas e envia para o Cloudinary:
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

      const [webpBuffer, avifBuffer, thumbBuffer] = await Promise.all([
        sharp(file.buffer)
          .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer(),
        sharp(file.buffer)
          .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
          .avif({ quality: 65 })
          .toBuffer(),
        sharp(file.buffer)
          .resize(400, 400, { fit: "cover" })
          .webp({ quality: 75 })
          .toBuffer(),
      ]);

      const [webp, avif, thumb] = await Promise.all([
        storageService.uploadBuffer(webpBuffer, "products", baseName),
        storageService.uploadBuffer(avifBuffer, "products", `${baseName}-avif`),
        storageService.uploadBuffer(thumbBuffer, "products/thumbs", `${baseName}-thumb`),
      ]);

      return {
        url: webp.url,
        avifUrl: avif.url,
        thumbUrl: thumb.url,
      };
    })
  );
}