
type ReactiveEffect = {
    callback: () => void;
    dependencies: Set<Set<ReactiveEffect>>;
    cleanups: Set<() => void>;
    active: boolean;
    ownsChildren: boolean;
    run: () => void;
};

let activeEffect: ReactiveEffect | undefined;
const effectStack: ReactiveEffect[] = [];

function runCleanups(cleanups: Set<() => void>): void {
    const pending = Array.from(cleanups);
    cleanups.clear();

    const errors: unknown[] = [];

    for (const cleanup of pending) {
        try {
            cleanup();
        } catch (error) {
            errors.push(error);
        }
    }

    if (errors.length > 0) {
        console.error(
            "pakpourUI Cleanup Errors:",
            errors
        );
    }
}

export function onCleanup(cleanup: () => void): void {
    if (!activeEffect) {
        throw new Error(
            "pakpourUI: onCleanup() must be called inside an active effect."
        );
    }

    activeEffect.cleanups.add(cleanup);
}

export function registerCleanup(cleanup: () => void): void {
    if (!activeEffect) {
        return;
    }

    activeEffect.cleanups.add(cleanup);
}

export function signal<T>(initialValue: T) {
    let value = initialValue;

    const subscribers = new Set<ReactiveEffect>();

    return {
        get value(): T {
            if (activeEffect) {
                subscribers.add(activeEffect);
                activeEffect.dependencies.add(subscribers);
            }

            return value;
        },

        set value(newValue: T) {
            if (Object.is(value, newValue)) return;

            value = newValue;

            Array.from(subscribers).forEach(effect => effect.run());
        }
    };
}


export function effect(
    callback: () => void,
    options?: {
        scope?: boolean;
        onError?: "log" | "throw";
    }
): () => void {
    const ownerEffect = activeEffect?.ownsChildren
        ? activeEffect
        : undefined;

    let stop: () => void;

    const reactiveEffect: ReactiveEffect = {
        callback,
        dependencies: new Set(),
        cleanups: new Set(),
        active: true,
        ownsChildren: options?.scope ?? false,

        run() {
            if (!this.active) return;
            if (activeEffect === this) return;

            runCleanups(this.cleanups);

            this.dependencies.forEach(dependency => {
                dependency.delete(this);
            });

            this.dependencies.clear();

            effectStack.push(this);
            activeEffect = this;

            try {
                this.callback();
            } catch (error) {
                if (options?.onError === "throw") {
                    stop();
                    throw error;
                }

                console.error("pakpourUI Effect Error:", error);
            } finally {
                effectStack.pop();
                activeEffect = effectStack[effectStack.length - 1];
            }
        }
    };

    stop = () => {
        if (!reactiveEffect.active) return;

        reactiveEffect.active = false;

        runCleanups(reactiveEffect.cleanups);

        reactiveEffect.dependencies.forEach(dependency => {
            dependency.delete(reactiveEffect);
        });

        reactiveEffect.dependencies.clear();

        ownerEffect?.cleanups.delete(stop);
    };

    ownerEffect?.cleanups.add(stop);

    reactiveEffect.run();

    return stop;
}

