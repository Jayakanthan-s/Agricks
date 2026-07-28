import React, { useEffect } from "react";
import { useBlocker } from "react-router-dom";
import { Modal } from "./ui/Modal";
import { Button } from "./ui/Button";
import { Save } from "lucide-react";

interface NavigationBlockerProps {
    isDirty: boolean;
    onSaveDraft?: () => void | Promise<void>;
    onDiscard?: () => void;
}

export const NavigationBlocker: React.FC<NavigationBlockerProps> = ({ isDirty, onSaveDraft, onDiscard }) => {
    // Catch internal SPA navigations 
    const blocker = useBlocker(
        ({ currentLocation, nextLocation }) =>
            isDirty && currentLocation.pathname !== nextLocation.pathname
    );

    // Catch browser reloads, back button, and tab closes
    useEffect(() => {
        if (!isDirty) return;

        const handleBeforeUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = "You have unsaved changes. Are you sure you want to leave?";
        };

        window.addEventListener("beforeunload", handleBeforeUnload);
        return () => window.removeEventListener("beforeunload", handleBeforeUnload);
    }, [isDirty]);

    const handleSaveDraft = async () => {
        if (onSaveDraft) {
            await onSaveDraft();
        }
        blocker.proceed && blocker.proceed();
    };

    const handleDiscard = () => {
        if (onDiscard) {
            onDiscard();
        }
        blocker.proceed && blocker.proceed();
    };

    const handleCancel = () => {
        blocker.reset && blocker.reset();
    };

    return (
        <Modal
            open={blocker.state === "blocked"}
            onClose={handleCancel}
            title="Unsaved Changes"
        >
            <div className="space-y-4">
                <p className="text-sm text-slate-600">
                    You have unsaved changes on this page. If you leave now, your changes will be lost.
                    <br className="mt-2" />
                    {onSaveDraft ? "Would you like to securely save this content as a draft?" : "Are you sure you want to discard your changes?"}
                </p>

                <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-slate-200">
                    <Button variant="outline" onClick={handleCancel}>
                        Keep Editing
                    </Button>

                    <Button
                        variant="danger"
                        onClick={handleDiscard}
                        className="sm:w-auto"
                    >
                        Discard Changes
                    </Button>

                    {onSaveDraft && (
                        <Button
                            variant="primary"
                            onClick={handleSaveDraft}
                            className="sm:w-auto bg-blue-600 hover:bg-blue-700 text-white shadow-md hover:shadow-lg transition-all border-none"
                        >
                            <Save className="h-4 w-4 mr-2" />
                            Save to Draft
                        </Button>
                    )}
                </div>
            </div>
        </Modal>
    );
};
