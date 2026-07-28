import React, { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../hooks/useApi";
import {
  Plus,
  Trash2,
  Edit2,
  Sparkles,
  AlertCircle,
  Inbox,
  Search,
  X,
} from "lucide-react";
import { SectionHeader } from "../components/SectionHeader";
import { NavigationBlocker } from "../components/NavigationBlocker";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { EmptyState } from "../components/ui/EmptyState";
import { Badge } from "../components/ui/Badge";
import { ToastContainer, useToast } from "../components/ui/Toast";

// Skeleton card for loading state
const MaterialSkeleton: React.FC = () => (
  <div className="rounded-2xl border border-slate-200 bg-white p-5 animate-pulse">
    <div className="flex items-start gap-3 mb-3">
      <div className="h-9 w-9 rounded-lg bg-slate-200 shrink-0" />
      <div className="flex-1 min-w-0 space-y-2">
        <div className="h-4 w-28 bg-slate-200 rounded" />
        <div className="h-3 w-full bg-slate-200 rounded" />
        <div className="h-3 w-3/4 bg-slate-200 rounded" />
      </div>
    </div>
    <div className="flex justify-end gap-2 pt-3 mt-3 border-t border-slate-200">
      <div className="h-8 w-8 bg-slate-200 rounded-lg" />
      <div className="h-8 w-8 bg-slate-200 rounded-lg" />
    </div>
  </div>
);

export const Materials: React.FC = () => {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [initialName, setInitialName] = useState("");
  const [initialDesc, setInitialDesc] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: materials = [], isLoading } = useQuery<any[]>({
    queryKey: ["materials"],
    queryFn: () => api.get("/materials").then((res) => res.data),
  });

  // Fetch batches to show usage counts per material
  const { data: batches = [] } = useQuery<any[]>({
    queryKey: ["batches"],
    queryFn: () => api.get("/batches").then((res) => res.data),
  });

  // Compute usage count per material
  const materialUsageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    batches.forEach((b: any) => {
      b.materials?.forEach((bm: any) => {
        const key = bm.material_id;
        counts[key] = (counts[key] || 0) + 1;
      });
    });
    return counts;
  }, [batches]);

  const createMutation = useMutation({
    mutationFn: (newMat: { name: string; description: string }) =>
      api.post("/materials", newMat),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["materials"] });
      resetForm();
      toast.success("Material created", "The material has been added successfully.");
    },
    onError: (err: any) => {
      setError(err.response?.data?.error || "Failed to create material");
    },
  });

  const updateMutation = useMutation({
    mutationFn: (updatedMat: { id: string; name: string; description: string }) =>
      api.put(`/materials/${updatedMat.id}`, {
        name: updatedMat.name,
        description: updatedMat.description,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["materials"] });
      resetForm();
      toast.success("Material updated", "Changes saved successfully.");
    },
    onError: (err: any) => {
      setError(err.response?.data?.error || "Failed to update material");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/materials/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["materials"] });
      setDeleteConfirmId(null);
      toast.success("Material deleted", "The material has been removed.");
    },
    onError: (err: any) => {
      toast.error("Delete failed", err.response?.data?.error || "Failed to delete material");
    },
  });

  const resetForm = () => {
    setName("");
    setDescription("");
    setInitialName("");
    setInitialDesc("");
    setEditingId(null);
    setError(null);
    setIsOpen(false);
  };

  const handleEdit = (mat: any) => {
    setEditingId(mat.id);
    setName(mat.name);
    setDescription(mat.description || "");
    setInitialName(mat.name);
    setInitialDesc(mat.description || "");
    setError(null);
    setIsOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Material name is required");
      return;
    }
    if (editingId) {
      updateMutation.mutate({ id: editingId, name, description });
    } else {
      createMutation.mutate({ name, description });
    }
  };

  const isDirty = isOpen && (name !== initialName || description !== initialDesc);

  const handleClose = () => {
    if (isDirty) {
      if (window.confirm("You have unsaved changes. Are you sure you want to discard them?")) {
        setIsOpen(false);
      }
    } else {
      setIsOpen(false);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

  // Filter materials by search query
  const filteredMaterials = useMemo(() => {
    if (!searchQuery.trim()) return materials;
    const q = searchQuery.toLowerCase();
    return materials.filter(
      (m: any) =>
        m.name?.toLowerCase().includes(q) ||
        m.description?.toLowerCase().includes(q)
    );
  }, [materials, searchQuery]);

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* ===== HEADER WITH SEARCH ===== */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <SectionHeader
          title="Materials Database"
          subtitle="Define and manage reusable raw materials used for experimental sustainable bricks."
        />
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {/* Search bar */}
          <div className="relative flex-1 sm:w-56">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" />
            <input
              type="text"
              placeholder="Search materials..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 pl-9 pr-9 text-sm text-slate-800 bg-white border border-slate-200 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Button
            onClick={() => {
              resetForm();
              setIsOpen(true);
            }}
            icon={<Plus className="h-4 w-4" />}
            className="shrink-0"
          >
            Add Material
          </Button>
        </div>
      </div>

      {/* ===== CONTENT ===== */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <MaterialSkeleton key={`skel-${i}`} />
          ))}
        </div>
      ) : filteredMaterials.length > 0 ? (
        <>
          {/* Results count */}
          {searchQuery && (
            <p className="text-xs text-slate-500">
              Found {filteredMaterials.length} material{filteredMaterials.length !== 1 ? "s" : ""}
              {searchQuery ? ` matching "${searchQuery}"` : ""}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredMaterials.map((mat: any, index: number) => {
              const usageCount = materialUsageCounts[mat.id] || 0;
              return (
                <div
                  key={mat.id}
                  className="animate-fade-in"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <Card
                    hover
                    padding="lg"
                    className="group hover:border-slate-300 transition-all duration-300"
                  >
                    <div className="flex items-start gap-3 mb-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 border border-blue-500/15 group-hover:bg-blue-500/15 group-hover:border-blue-500/25 transition-all duration-300">
                        <Sparkles className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base font-bold text-slate-800 tracking-tight truncate group-hover:text-blue-600 transition-colors">
                            {mat.name}
                          </h3>
                          {usageCount > 0 && (
                            <Badge variant="outline" size="sm" className="shrink-0">
                              {usageCount} batch{usageCount !== 1 ? "es" : ""}
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-slate-400 line-clamp-3 leading-relaxed mt-1.5">
                          {mat.description || (
                            <span className="italic text-slate-600">No description provided.</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 justify-end mt-4 pt-3.5 border-t border-slate-200 opacity-60 group-hover:opacity-100 transition-all duration-300">
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Edit2 className="h-3.5 w-3.5" />}
                        onClick={() => handleEdit(mat)}
                        className="hover:text-blue-600 hover:bg-blue-500/10"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => setDeleteConfirmId(mat.id)}
                        className="hover:text-red-400 hover:bg-red-500/10"
                      />
                    </div>
                  </Card>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <Card padding="lg">
          <EmptyState
            icon={searchQuery ? <Search className="h-8 w-8" /> : <Inbox className="h-8 w-8" />}
            title={searchQuery ? "No materials match your search" : "No materials defined"}
            description={
              searchQuery
                ? `No materials found matching "${searchQuery}". Try a different search term.`
                : "Create reusable materials like Plastic Waste, Fly Ash, or Quarry Dust first to start casting experimental batches."
            }
            action={
              searchQuery ? (
                <Button
                  variant="outline"
                  onClick={() => setSearchQuery("")}
                  icon={<X className="h-4 w-4" />}
                >
                  Clear Search
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    resetForm();
                    setIsOpen(true);
                  }}
                  icon={<Plus className="h-4 w-4" />}
                >
                  Add Material
                </Button>
              )
            }
          />
        </Card>
      )}

      {/* ===== ADD/EDIT MODAL ===== */}
      <NavigationBlocker isDirty={isDirty} />
      <Modal
        open={isOpen}
        onClose={handleClose}
        title={editingId ? "Edit Material" : "Add Material"}
        description={editingId ? "Update the material's name and description." : "Create a new raw material for your experiments."}
        footer={
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              loading={isPending}
            >
              {editingId ? "Save Changes" : "Create Material"}
            </Button>
          </div>
        }
      >
        {error && (
          <div className="flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-600 p-3.5 rounded-xl text-sm mb-5">
            <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-5">
          <Input
            label="Material Name"
            placeholder="e.g. Fly Ash"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <div className="w-full">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Description
            </label>
            <textarea
              placeholder="Detailed description or grade specs..."
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-white border border-slate-200 hover:border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50 transition-all duration-200 resize-none"
            />
          </div>
        </form>
      </Modal>

      {/* ===== DELETE CONFIRMATION MODAL ===== */}
      <Modal
        open={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
        title="Delete Material"
        description="This action cannot be undone. This will break composition lists for batches containing it."
        size="sm"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={deleteMutation.isPending}
              onClick={() => {
                if (deleteConfirmId) deleteMutation.mutate(deleteConfirmId);
              }}
            >
              Delete
            </Button>
          </div>
        }
      >
        <div className="flex items-start gap-3 bg-red-500/5 border border-red-500/15 rounded-xl p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-400">
            <AlertCircle className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-800">
              Are you sure you want to delete this material?
            </p>
            <p className="text-xs text-slate-500 mt-1">
              This action is permanent and cannot be undone. Batches referencing this material may be affected.
            </p>
          </div>
        </div>
      </Modal>

      <ToastContainer toasts={toast.toasts} onDismiss={toast.dismissToast} />
    </div>
  );
};
