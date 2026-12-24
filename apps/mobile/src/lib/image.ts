import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import type { ClientImageInput } from "@kk/shared";
import type { ImageFormDataBuilder } from "@kk/client";

/** Long edge of uploaded photos: small enough for Vercel's 4.5 MB body limit. */
const MAX_EDGE = 1600;

export interface PickedImage {
  /** A local JPEG file, for the preview and the multipart upload. */
  uri: string;
  /** The same file as the form holds it. */
  image: ClientImageInput;
}

export type PickResult =
  | { status: "picked"; picked: PickedImage }
  | { status: "cancelled" }
  | { status: "denied"; message: string };

/**
 * Lets the user choose a photo from the library or take one, then converts
 * it to a JPEG no larger than 1600px. iPhones shoot HEIC, which the server
 * can't decode, and full-size photos are over Vercel's body limit.
 */
export async function pickRecipeImage(
  source: "library" | "camera",
): Promise<PickResult> {
  const permission =
    source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return {
      status: "denied",
      message:
        source === "camera"
          ? "KitchenKin needs camera access to take a photo. Turn it on in Settings."
          : "KitchenKin needs photo access to choose a photo. Turn it on in Settings.",
    };
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    quality: 1,
  };
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return { status: "cancelled" };

  const longEdge = Math.max(asset.width, asset.height);
  const resize =
    longEdge > MAX_EDGE
      ? [
          {
            resize:
              asset.width >= asset.height
                ? { width: MAX_EDGE }
                : { height: MAX_EDGE },
          },
        ]
      : [];
  const jpeg = await ImageManipulator.manipulateAsync(asset.uri, resize, {
    compress: 0.85,
    format: ImageManipulator.SaveFormat.JPEG,
    base64: true,
  });
  return {
    status: "picked",
    picked: {
      uri: jpeg.uri,
      image: {
        encoded: jpeg.base64 ?? "",
        fileName: `${asset.fileName?.replace(/\.\w+$/, "") || "photo"}.jpg`,
        fileType: "image/jpeg",
      },
    },
  };
}

/**
 * React Native's FormData can't hold bytes, only a file reference, so the
 * upload sends the picked JPEG by URI. `uriFor` returns the file of the
 * image the form holds.
 */
export function nativeImageFormData(
  uriFor: (image: ClientImageInput) => string | undefined,
): ImageFormDataBuilder {
  return (image) => {
    const uri = uriFor(image);
    if (!uri) throw new Error("Choose the photo again.");
    const body = new FormData();
    body.append("image", {
      uri,
      name: image.fileName,
      type: image.fileType,
    } as unknown as Blob);
    return body;
  };
}
