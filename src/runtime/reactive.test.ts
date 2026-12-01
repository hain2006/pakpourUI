import { describe, it, expect, vi } from "vitest";
import { signal, effect, onCleanup } from "./reactive";


describe("pakpourUI Reactive Runtime", () => {

    it("should create a reactive signal", () => {
        const count = signal(0);

        expect(count.value).toBe(0);

        count.value = 10;

        expect(count.value).toBe(10);
    });

    it("should execute effect when signal changes", () => {
        const count = signal(0);
        let result = 0;

        effect(() => {
            result = count.value;
        });

        expect(result).toBe(0);

        count.value = 5;

        expect(result).toBe(5);
    });

    it("should not trigger effect when value does not change", () => {
        const count = signal(10);
        let executions = 0;

        effect(() => {
            count.value;
            executions++;
        });

        count.value = 10;

        expect(executions).toBe(1);
    });

    it("should update dynamic dependencies and stop effects", () => {
        const condition = signal(true);
        const left = signal("left");
        const right = signal("right");

        const values: string[] = [];

        const stop = effect(() => {
            values.push(
                condition.value
                    ? left.value
                    : right.value
            );
        });

        expect(values).toEqual(["left"]);

        left.value = "updated";
        expect(values).toEqual(["left", "updated"]);

        condition.value = false;
        expect(values).toEqual(["left", "updated", "right"]);

        left.value = "ignored";
        expect(values).toEqual(["left", "updated", "right"]);

        right.value = "new";
        expect(values).toEqual([
            "left",
            "updated",
            "right",
            "new"
        ]);

        stop();

        right.value = "stopped";

        expect(values).toEqual([
            "left",
            "updated",
            "right",
            "new"
        ]);
    });

    it("should restore parent effect after nested effect", () => {
        const beforeNested = signal(0);
        const afterNested = signal(0);
        const inner = signal(0);

        const outerValues: string[] = [];
        const innerValues: number[] = [];

        let stopInner: (() => void) | undefined;

        const stopOuter = effect(() => {
            outerValues.push(`before:${beforeNested.value}`);

            if (!stopInner) {
                stopInner = effect(() => {
                    innerValues.push(inner.value);
                });
            }

            outerValues.push(`after:${afterNested.value}`);
        });

        afterNested.value = 1;
        inner.value = 1;

        expect(outerValues).toEqual([
            "before:0",
            "after:0",
            "before:0",
            "after:1"
        ]);

        expect(innerValues).toEqual([0, 1]);

        stopOuter();
        stopInner?.();
    });

    it("should prevent an effect from running recursively", () => {
        const count = signal(0);
        let executions = 0;

        const stop = effect(() => {
            executions++;

            if (count.value < 2) {
                count.value++;
            }
        });

        expect(count.value).toBe(1);
        expect(executions).toBe(1);

        count.value = 2;

        expect(executions).toBe(2);

        stop();
    });

    it("should handle effect errors and restore the effect stack", () => {
        const first = signal(0);
        const second = signal(0);

        const values: number[] = [];
        const errors: unknown[] = [];

        const errorSpy = vi
            .spyOn(console, "error")
            .mockImplementation((...args) => {
                errors.push(args[1]);
            });

        const stop = effect(() => {
            const value = first.value;

            if (value === 1) {
                throw new Error("Test error");
            }

            values.push(value);
        });

        first.value = 1;
        second.value = 1;

        expect(values).toEqual([0]);
        expect(errors).toHaveLength(1);
        expect(errors[0]).toBeInstanceOf(Error);

        stop();
        errorSpy.mockRestore();
    });

    it("should track dependencies after an effect error", () => {
        const errorSpy = vi
            .spyOn(console, "error")
            .mockImplementation(() => { });

        const trigger = signal(0);
        const recovery = signal(0);

        const values: number[] = [];

        const stop = effect(() => {
            trigger.value;

            if (trigger.value === 1) {
                throw new Error("Test error");
            }

            values.push(recovery.value);
        });

        trigger.value = 1;
        recovery.value = 2;

        expect(values).toEqual([0]);

        trigger.value = 2;

        expect(values).toEqual([0, 2]);

        recovery.value = 3;

        expect(values).toEqual([0, 2, 3]);

        errorSpy.mockRestore();
        stop();
    });

    it("should clean up child effects when scoped parent reruns", () => {
        const enabled = signal(true);
        const child = signal(0);

        const childValues: number[] = [];

        effect(() => {
            if (enabled.value) {
                effect(() => {
                    childValues.push(child.value);
                });
            }
        }, { scope: true });

        expect(childValues).toEqual([0]);

        enabled.value = false;

        child.value = 1;

        expect(childValues).toEqual([0]);

        enabled.value = true;

        expect(childValues).toEqual([0, 1]);

        child.value = 2;

        expect(childValues).toEqual([0, 1, 2]);
    });


    it("should run cleanup before effect reruns", () => {
        const count = signal(0);
        const cleanup = vi.fn();
        const values: number[] = [];

        const stop = effect(() => {
            const value = count.value;
            values.push(value);

            onCleanup(() => {
                cleanup(value);
            });
        });

        count.value = 1;

        expect(cleanup).toHaveBeenCalledTimes(1);
        expect(cleanup).toHaveBeenCalledWith(0);
        expect(values).toEqual([0, 1]);

        stop();

        expect(cleanup).toHaveBeenCalledTimes(2);
        expect(cleanup).toHaveBeenLastCalledWith(1);
    });

    it("should run cleanup when effect is stopped", () => {
        const cleanup = vi.fn();

        const stop = effect(() => {
            onCleanup(cleanup);
        });

        expect(cleanup).not.toHaveBeenCalled();

        stop();

        expect(cleanup).toHaveBeenCalledTimes(1);
    });

    it("should throw when onCleanup is called outside an effect", () => {
        expect(() => {
            onCleanup(() => { });
        }).toThrow(
            "pakpourUI: onCleanup() must be called inside an active effect."
        );
    });
    it("should run all cleanups even if one cleanup throws", () => {
        const cleanup1 = vi.fn(() => {
            throw new Error("Cleanup failed");
        });

        const cleanup2 = vi.fn();

        const stop = effect(() => {
            onCleanup(cleanup1);
            onCleanup(cleanup2);
        });

        const consoleSpy = vi
            .spyOn(console, "error")
            .mockImplementation(() => { });

        stop();

        expect(cleanup1).toHaveBeenCalledTimes(1);
        expect(cleanup2).toHaveBeenCalledTimes(1);

        consoleSpy.mockRestore();
    });
    it("should rerun effect even if a cleanup throws", () => {
        const count = signal(0);
        const callback = vi.fn();
        const consoleSpy = vi
            .spyOn(console, "error")
            .mockImplementation(() => { });

        effect(() => {
            count.value;
            callback();

            onCleanup(() => {
                throw new Error("Cleanup failed");
            });
        });

        count.value = 1;

        expect(callback).toHaveBeenCalledTimes(2);

        consoleSpy.mockRestore();
    });
    it("should rethrow effect errors when onError is throw", () => {
        const trigger = signal(0);
        const expectedError = new Error("Hydration failed");

        const consoleSpy = vi
            .spyOn(console, "error")
            .mockImplementation(() => { });

        expect(() => {
            effect(() => {
                trigger.value;

                throw expectedError;
            }, {
                onError: "throw"
            });
        }).toThrow(expectedError);

        consoleSpy.mockRestore();
    });

});