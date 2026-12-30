import { useState, useEffect, useRef, useCallback } from 'react';
import type { Uso } from '@/lib/usos';
import { noSeMide } from '@/modules/medidas/propio';

/**
 * Returns a debounced value that only updates after the specified delay
 */
export function useDebounce<T>(value: T, delay: number): T {
    const [debouncedValue, setDebouncedValue] = useState<T>(value);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        return () => {
            clearTimeout(timer);
        };
    }, [value, delay]);

    return debouncedValue;
}

/**
 * Returns a debounced callback that only executes after the specified delay
 */
export function useDebouncedCallback<T extends (...args: unknown[]) => void>(
    callback: T,
    delay: number
): T {
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);
    const callbackRef = useRef(callback);

    // Keep callback ref updated
    useEffect(() => {
        callbackRef.current = callback;
    }, [callback]);

    const debouncedCallback = useCallback(
        (...args: Parameters<T>) => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
            timeoutRef.current = setTimeout(() => {
                callbackRef.current(...args);
            }, delay);
        },
        [delay]
    ) as T;

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, []);

    return debouncedCallback;
}

/** Anota que alguien usó una herramienta: abrió un archivo, copió, descargó. La visita la cuenta aparte la carcasa del catálogo (lib/visita-herramienta.ts). */
export function useToolTracking(toolSlug: string) {
    const trackImmediate = useCallback((action: Uso, metadata?: Record<string, unknown>) => {
        if (noSeMide()) return;
        fetch(`/api/tools/public/${toolSlug}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, metadata }) })
            // Se lee la respuesta aunque no se use: sin leerla, Chrome deja la petición «pendiente».
            .then((r) => r.arrayBuffer()).catch(() => undefined);
    }, [toolSlug]);
    return { trackImmediate };
}
