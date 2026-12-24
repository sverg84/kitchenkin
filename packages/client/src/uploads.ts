import {
  ApiRequestError,
  recipeDraftSchema,
  type ApiClient,
  type ClientImageInput,
  type ImageInput,
  type RecipeDraft,
} from "@kk/shared";

/**
 * Builds the multipart body for a picked image. Each platform has its own:
 * web makes a `Blob` from the base64 bytes; React Native, which can't, sends
 * the picked file's URI (`{ uri, name, type }`).
 */
export type ImageFormDataBuilder = (image: ClientImageInput) => FormData;

/** Web: rebuilds the form's base64 image as a `Blob` part. */
export const blobImageFormData: ImageFormDataBuilder = (image) => {
  const bytes = Uint8Array.from(atob(image.encoded), (c) => c.charCodeAt(0));
  const body = new FormData();
  body.append(
    "image",
    new Blob([bytes], { type: image.fileType }),
    image.fileName,
  );
  return body;
};

/** False when the response carried no `{ error }` body (createApiClient's fallback text). */
function hasServerMessage(error: ApiRequestError): boolean {
  return !error.message.startsWith("Request failed (");
}

const OFFLINE =
  "Couldn't reach KitchenKin. Check your connection and try again.";

/** Uploads a recipe photo. Throws with a message the user can read. */
export async function uploadRecipeImage(
  apiClient: ApiClient,
  body: FormData,
): Promise<ImageInput> {
  try {
    return await apiClient.post<ImageInput>("/api/image-upload", { body });
  } catch (error) {
    if (error instanceof ApiRequestError) {
      throw new Error(
        error.status === 400
          ? error.message
          : `Photo upload failed (${error.status}). Try again.`,
      );
    }
    throw new Error(OFFLINE);
  }
}

/** Asks the server to draft a recipe from a photo. Throws with a message the user can read. */
export async function draftRecipeFromPhoto(
  apiClient: ApiClient,
  body: FormData,
): Promise<RecipeDraft> {
  let json: unknown;
  try {
    json = await apiClient.post<unknown>("/api/recipe-drafts", { body });
  } catch (error) {
    if (error instanceof ApiRequestError) {
      // The route's messages (not food, rate limited, model failed) are
      // written for users; a response without one gets a generic message.
      throw new Error(
        hasServerMessage(error)
          ? error.message
          : `Couldn't read the photo (${error.status}). Try again.`,
      );
    }
    throw new Error(OFFLINE);
  }
  const parsed = recipeDraftSchema.safeParse(
    (json as { draft?: unknown } | null)?.draft,
  );
  if (!parsed.success) {
    throw new Error(
      "Couldn't read the photo. Try again, or fill in the recipe yourself.",
    );
  }
  return parsed.data;
}
