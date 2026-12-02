import { useCallback, useEffect, useState } from "react";
import { fetchContentEntries } from "./content";

export function useContentEntries(category = null) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setEntries(await fetchContentEntries(category));
    } catch (loadError) {
      setEntries([]);
      setError(loadError?.message || "Could not load RK7 photos. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    let current = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const data = await fetchContentEntries(category);
        if (current) setEntries(data);
      } catch (loadError) {
        if (current) {
          setEntries([]);
          setError(loadError?.message || "Could not load RK7 photos. Please try again.");
        }
      } finally {
        if (current) setLoading(false);
      }
    };
    load();
    return () => { current = false; };
  }, [category]);

  return { entries, setEntries, loading, error, reload };
}
