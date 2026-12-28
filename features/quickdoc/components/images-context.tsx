"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { DocImage, DocTemplate, DocValues, ImageMap } from "@/features/quickdoc/types";
import { getImages, putImage } from "@/features/quickdoc/lib/images";
import { processPhoto } from "@/features/quickdoc/lib/logo";
import { imageIds, newId } from "@/features/quickdoc/lib/values";

export type DocImages = {
  map: ImageMap;
  /** Reduz, guarda neste navegador e devolve a referência. Lança `LogoError` com a mensagem pronta. */
  add: (file: Blob, caption?: string) => Promise<DocImage>;
};

const Ctx = createContext<DocImages>({ map: {}, add: () => Promise.reject(new Error("sem armazenamento de imagens")) });
export const DocImagesProvider = Ctx.Provider;
export const useDocImages = () => useContext(Ctx);

/** Abre as fotos usadas no documento. */
export function useImageStore(template: DocTemplate, values: DocValues): DocImages {
  const [map, setMap] = useState<ImageMap>({});
  const asked = useRef(new Set<string>());
  const wanted = imageIds(template, values).join("|");
  useEffect(() => {
    const missing = wanted.split("|").filter((id) => id && !asked.current.has(id));
    if (!missing.length) return;
    missing.forEach((id) => asked.current.add(id));
    void getImages(missing).then(
      (found) => setMap((m) => ({ ...m, ...found })),
      () => {},
    );
  }, [wanted]);

  const add = useCallback(async (file: Blob, caption = "") => {
    const { dataUrl, width, height } = await processPhoto(file);
    const id = newId("i");
    asked.current.add(id);
    await putImage(id, dataUrl);
    setMap((m) => ({ ...m, [id]: dataUrl }));
    return { id, caption, width, height };
  }, []);
  return useMemo(() => ({ map, add }), [map, add]);
}
