import { v2 as cloudinary, UploadApiResponse } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export class StorageService {
  async uploadBuffer(
    buffer: Buffer,
    folder: string,
    publicId?: string
  ): Promise<{ key: string; url: string }> {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: `dup-ecommerce/${folder}`,
          public_id: publicId,
          resource_type: "image",
        },
        (error, result?: UploadApiResponse) => {
          if (error || !result) {
            return reject(error || new Error("Falha no upload para o Cloudinary."));
          }
          return resolve({
            key: result.public_id,
            url: result.secure_url,
          });
        }
      );

      uploadStream.end(buffer);
    });
  }

  async deleteFile(publicId: string): Promise<void> {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  }
}

export const storageService = new StorageService();