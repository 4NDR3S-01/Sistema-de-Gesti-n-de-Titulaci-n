import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ApiError } from "@/lib/api";
import { onDataChanged } from "@/lib/live-sync";

/**
 * Carga un recurso de la API, lo vuelve a pedir cada vez que la pantalla
 * recupera el foco (p. ej. al volver de un formulario) y expone `refresh`
 * para el gesto de deslizar hacia abajo. Con `live` (por defecto) también se recarga
 * sola cuando otra persona cambia algo; los formularios lo apagan para no pisar lo escrito.
 */
export function useResource<T>(load: () => Promise<T>, { live = true }: { live?: boolean } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const loadRef = useRef(load);
  // Siempre usa la última función de carga (p. ej. con filtros nuevos).
  useEffect(() => {
    loadRef.current = load;
  });

  const run = useCallback(async (manual: boolean) => {
    if (manual) setRefreshing(true);
    try {
      setData(await loadRef.current());
      setError(null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught : new ApiError(0, "error", "No se pudo cargar la información."));
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Solo la pantalla visible se recarga al instante; las demás lo hacen al volver a ella.
  useFocusEffect(
    useCallback(() => {
      void run(false);
      return live ? onDataChanged(() => void run(false)) : undefined;
    }, [run, live]),
  );

  const refresh = useCallback(() => run(true), [run]);
  const reload = useCallback(() => run(false), [run]);
  return { data, error, refreshing, refresh, reload, setData };
}
