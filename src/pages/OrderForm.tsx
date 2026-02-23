import { useState, useMemo, useEffect, Fragment } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Send, Upload, X, Paperclip, UserCircle2 } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import sample1Img from "@/assets/samples/sample-1.png";
import sample2Img from "@/assets/samples/sample-2.png";
import sample3Img from "@/assets/samples/sample-3.png";
import sample4Img from "@/assets/samples/sample-4.png";
import sample5Img from "@/assets/samples/sample-5.png";
import sample6Img from "@/assets/samples/sample-6.png";
import sample7Img from "@/assets/samples/sample-7.png";

const sampleImages: Record<number, string> = { 1: sample1Img, 2: sample2Img, 3: sample3Img, 4: sample4Img, 5: sample5Img, 6: sample6Img, 7: sample7Img };
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabaseFetch } from "@/lib/supabaseApi";
import { supabase } from "@/integrations/supabase/client";
import { getConfigForType, getOrderTypeLabel, type OrderType } from "@/lib/checklist";

export default function OrderForm() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const orderType = (searchParams.get("type") as OrderType) || "new_order";
  const checklistConfig = useMemo(() => getConfigForType(orderType), [orderType]);
  const checklistItems = checklistConfig.items;

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [selectedSamples, setSelectedSamples] = useState<number[]>([]);
  const [sampleFiles, setSampleFiles] = useState<Record<number, File[]>>({});
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [checklistFiles, setChecklistFiles] = useState<Record<number, File[]>>({});
  const [checklistComments, setChecklistComments] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState<boolean[]>(() => new Array(checklistItems.length).fill(false));
  const [submitting, setSubmitting] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);

  // Auto-fill from profile if logged in
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        setCurrentUserId(session.user.id);
        setEmail(session.user.email || "");
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, phone")
          .eq("user_id", session.user.id)
          .maybeSingle();
        if (profile) {
          if (profile.full_name) setName(profile.full_name);
          if (profile.phone) setPhone(profile.phone);
        }
        setProfileLoaded(true);
      }
    });
  }, []);


  const allChecked = checked.every(Boolean);

  // Item can be checked only if file is attached; previous items must be checked
  // Items 1 and 8 also accept a comment as alternative to file
  const canCheckItem = (index: number): boolean => {
    const hasFile = (checklistFiles[index]?.length ?? 0) > 0;
    const hasComment = (checklistComments[index]?.trim().length ?? 0) > 0;
    const isFileOnly = checklistConfig.fileOnlyIndices.includes(index);
    // Must have a file, or (for non-file-only items) a comment
    if (!hasFile && (isFileOnly || !hasComment)) return false;
    if (index === 0) return true;
    return checked[index - 1];
  };

  // For facades_order: require at least one sample selected with a file attached
  const hasSamplesWithFiles = orderType === "facades_order"
    ? selectedSamples.length > 0 && selectedSamples.some((num) => (sampleFiles[num]?.length ?? 0) > 0)
    : true;

  const canSubmit = name.trim() && phone.trim() && !submitting && hasSamplesWithFiles;

  const toggleCheck = (index: number) => {
    if (!canCheckItem(index)) return;
    setChecked((prev) => {
      const next = [...prev];
      next[index] = !next[index];
      // Uncheck all subsequent items when unchecking
      if (!next[index]) {
        for (let j = index + 1; j < next.length; j++) next[j] = false;
      }
      return next;
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files!);
      const error = validateFiles(newFiles);
      if (error) {
        toast({ title: "Недопустимый файл", description: error, variant: "destructive" });
        e.target.value = "";
        return;
      }
      setFiles((prev) => [...prev, ...newFiles]);
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleChecklistFileChange = (checklistIndex: number, e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files!);
      const error = validateFiles(newFiles);
      if (error) {
        toast({ title: "Недопустимый файл", description: error, variant: "destructive" });
        e.target.value = "";
        return;
      }
      setChecklistFiles((prev) => ({
        ...prev,
        [checklistIndex]: [...(prev[checklistIndex] || []), ...newFiles],
      }));
    }
  };

  const removeChecklistFile = (checklistIndex: number, fileIndex: number) => {
    setChecklistFiles((prev) => ({
      ...prev,
      [checklistIndex]: (prev[checklistIndex] || []).filter((_, i) => i !== fileIndex),
    }));
  };

  const MAX_FILE_SIZE_MB = 50;

  const validateFiles = (fileList: File[]): string | null => {
    for (const file of fileList) {
      if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        return `Файл «${file.name}» слишком большой. Максимум ${MAX_FILE_SIZE_MB} МБ`;
      }
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    // Validate field lengths
    if (name.trim().length > 100) {
      toast({ title: "Ошибка", description: "Имя не должно превышать 100 символов", variant: "destructive" });
      return;
    }
    if (phone.trim().length > 30) {
      toast({ title: "Ошибка", description: "Телефон не должен превышать 30 символов", variant: "destructive" });
      return;
    }
    if (email.trim().length > 255) {
      toast({ title: "Ошибка", description: "Email не должен превышать 255 символов", variant: "destructive" });
      return;
    }
    if (description.trim().length > 3000) {
      toast({ title: "Ошибка", description: "Описание не должно превышать 3000 символов", variant: "destructive" });
      return;
    }

    // Validate files
    const allUploadedFiles = [
      ...files,
      ...Object.values(checklistFiles).flat(),
      ...Object.values(sampleFiles).flat(),
    ];
    const fileError = validateFiles(allUploadedFiles);
    if (fileError) {
      toast({ title: "Недопустимый файл", description: fileError, variant: "destructive" });
      return;
    }

    setSubmitting(true);

    try {
      const confirmedItems = checklistItems
        .map((item, i) => {
          if (!checked[i]) return null;
          const comment = checklistComments[i]?.trim();
          return comment ? `${item} — ${comment}` : item;
        })
        .filter(Boolean) as string[];
      
      const samplesInfo = selectedSamples.length > 0
        ? `\n\nВыбранные черновые образцы: №${selectedSamples.sort((a, b) => a - b).join(", №")}`
        : "";

      const orderPayload = {
        client_name: name.trim(),
        client_phone: phone.trim(),
        client_email: email.trim() || null,
        description: (description.trim() + samplesInfo).trim() || null,
        order_type: orderType,
        checklist_items: confirmedItems,
        user_id: currentUserId,
      };

      let orderId: string;

      if (currentUserId) {
        // Authenticated user: use Supabase SDK so JWT is sent correctly
        console.log("[OrderForm] inserting as authenticated user, payload:", orderPayload);
        const { data: orderData, error } = await supabase
          .from("orders")
          .insert(orderPayload)
          .select("id")
          .single();
        console.log("[OrderForm] insert result:", { orderData, error });
        if (error || !orderData) throw new Error(error?.message || "No order returned");
        orderId = orderData.id;
      } else {
        // Anonymous: use raw fetch with anon key (RLS allows it)
        console.log("[OrderForm] inserting as anonymous user, payload:", orderPayload);
        const { data: orderData, error } = await supabaseFetch<{ id: string }[]>("orders", {
          method: "POST",
          body: orderPayload,
          prefer: "return=representation",
        });
        console.log("[OrderForm] anon insert result:", { orderData, error });
        if (error || !orderData?.[0]) throw new Error(error || "No order returned");
        orderId = orderData[0].id;
      }

      

      // Collect all files: general + checklist-attached
      const allFiles: { file: File; prefix: string }[] = [
        ...files.map((f) => ({ file: f, prefix: "" })),
        ...Object.entries(checklistFiles).flatMap(([idx, fList]) =>
          fList.map((f) => ({ file: f, prefix: `checklist_${idx}_` }))
        ),
        ...Object.entries(sampleFiles).flatMap(([num, fList]) =>
          fList.map((f) => ({ file: f, prefix: `sample_${num}_` }))
        ),
      ];

      if (allFiles.length > 0) {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
        // Use user's JWT if logged in, otherwise anon key
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        const authToken = currentSession?.access_token || supabaseKey;

        // Upload files in parallel (batches of 3 to avoid overwhelming the network)
        const BATCH_SIZE = 3;
        for (let i = 0; i < allFiles.length; i += BATCH_SIZE) {
          const batch = allFiles.slice(i, i + BATCH_SIZE);
          await Promise.all(
            batch.map(async ({ file, prefix }) => {
              const safeName = file.name.replace(/[^\w.\-]/g, '_');
              const filePath = `${orderId}/${prefix}${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${safeName}`;
              const uploadRes = await fetch(
                `${supabaseUrl}/storage/v1/object/order-files/${filePath}`,
                {
                  method: "POST",
                  headers: {
                    "apikey": supabaseKey,
                    "Authorization": `Bearer ${authToken}`,
                  },
                  body: file,
                }
              );

              if (uploadRes.ok) {
                await supabaseFetch("order_files", {
                  method: "POST",
                  body: {
                    order_id: orderId,
                    file_name: file.name,
                    file_path: filePath,
                    file_type: file.type || null,
                  },
                  prefer: "return=minimal",
                });
              }
            })
          );
        }
      }

      toast({
        title: "Заказ отправлен!",
        description: "Ваш заказ успешно принят. Менеджер свяжется с вами.",
      });

      // Redirect logged-in clients to their cabinet, others to home
      navigate(currentUserId ? "/cabinet" : "/");

    } catch (error: any) {
      console.error("Submit error:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось отправить заказ. Попробуйте ещё раз.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout>
      <div className="container max-w-2xl px-3 sm:px-6 py-6 sm:py-8">
        <h1 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">
          {getOrderTypeLabel(orderType)}
        </h1>

        {/* Profile autofill hint for logged-in users */}
        {currentUserId && profileLoaded && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border bg-accent/40 px-4 py-2 text-sm text-accent-foreground">
            <UserCircle2 className="h-4 w-4 shrink-0" />
            Ваши данные подставлены автоматически из профиля
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Client info */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Имя *</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Иван Иванов" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Телефон *</Label>
              <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 (999) 123-45-67" required />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Описание проекта</Label>
            <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Опишите ваш проект подробно..." rows={4} />
          </div>

          {/* File upload */}
          <div className="space-y-2">
            <Label>Файлы (фото, чертежи, PDF)</Label>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" asChild>
                <label className="cursor-pointer">
                  <Upload className="mr-1 h-4 w-4" />
                  Загрузить файлы
                  <input type="file" multiple className="hidden" onChange={handleFileChange} />
                </label>
              </Button>
            </div>
            {files.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {files.map((file, i) => (
                  <div key={i} className="flex items-center gap-1 rounded bg-muted px-2 py-1 text-sm">
                    <span className="max-w-[150px] truncate">{file.name}</span>
                    <button type="button" onClick={() => removeFile(i)} className="text-muted-foreground hover:text-foreground">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Facade samples — only for facades_order */}
          {orderType === "facades_order" && (
            <Card className="border-2">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold">
                  🪵 Черновые фрезерованные образцы (стандартные)
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Выберите нужные образцы для вашего заказа (15 стандартных вариантов)
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {Array.from({ length: 15 }, (_, i) => i + 1).map((num) => {
                    const isSelected = selectedSamples.includes(num);
                    const attachedFiles = sampleFiles[num] || [];
                    return (
                      <div key={num} className={`rounded-lg border-2 p-3 transition-all ${
                        isSelected
                          ? "border-primary bg-primary/10"
                          : "border-border"
                      }`}>
                        {sampleImages[num] && (
                          <img
                            src={sampleImages[num]}
                            alt={`Образец №${num}`}
                            className="w-full h-32 object-cover rounded mb-2 cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => setPreviewImage(sampleImages[num])}
                          />
                        )}
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() =>
                              setSelectedSamples((prev) =>
                                isSelected ? prev.filter((n) => n !== num) : [...prev, num]
                              )
                            }
                          />
                          <span className={`text-sm font-medium flex-1 ${isSelected ? "text-primary" : "text-muted-foreground"}`}>
                            Образец №{num}
                          </span>
                          <Button type="button" variant="ghost" size="icon"
                            className={`shrink-0 h-7 w-7 ${attachedFiles.length > 0 ? "text-success" : "text-muted-foreground"}`}
                            asChild onClick={(e) => e.stopPropagation()}>
                            <label className="cursor-pointer">
                              <Paperclip className="h-3.5 w-3.5" />
                              <input type="file" multiple className="hidden"
                                onChange={(e) => {
                                  if (e.target.files) {
                                    const newFiles = Array.from(e.target.files);
                                    const error = validateFiles(newFiles);
                                    if (error) {
                                      toast({ title: "Недопустимый файл", description: error, variant: "destructive" });
                                      e.target.value = "";
                                      return;
                                    }
                                    setSampleFiles((prev) => ({
                                      ...prev,
                                      [num]: [...(prev[num] || []), ...newFiles],
                                    }));
                                    if (!isSelected) {
                                      setSelectedSamples((prev) => [...prev, num]);
                                    }
                                  }
                                }}
                              />
                            </label>
                          </Button>
                        </div>
                        {attachedFiles.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2 ml-6">
                            {attachedFiles.map((file, fi) => (
                              <div key={fi} className="flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-xs">
                                <span className="max-w-[100px] truncate">{file.name}</span>
                                <button type="button" onClick={() =>
                                  setSampleFiles((prev) => ({
                                    ...prev,
                                    [num]: (prev[num] || []).filter((_, i) => i !== fi),
                                  }))
                                } className="text-muted-foreground hover:text-foreground">
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {selectedSamples.length > 0 ? (
                  <p className="text-sm text-primary mt-3 font-medium">
                    Выбрано образцов: {selectedSamples.length}
                  </p>
                ) : (
                  <p className="text-xs text-destructive/70 mt-3">
                    Выберите хотя бы один образец и прикрепите файл с описанием для отправки заказа
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Gatekeeper Checklist — only for non-small orders */}
          {orderType !== "small_order" && (
            <Card className="border-2">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold">
                  ✅ Проверьте перед отправкой
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Все пункты должны быть отмечены для отправки заказа
                </p>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
                  {checklistItems.map((item, i) => {
                    const locked = i > 0 && !checked[i - 1];
                    const hasFiles = (checklistFiles[i]?.length ?? 0) > 0;
                    const hasComment = (checklistComments[i]?.trim().length ?? 0) > 0;
                    const checkable = canCheckItem(i);

                    const isFileOnly = checklistConfig.fileOnlyIndices.includes(i);
                    return (
                    <div key={i} className={`space-y-2 ${locked ? "opacity-50 pointer-events-none" : ""}`}>
                      <label
                        className="flex items-center gap-3 rounded-md border p-3 cursor-pointer transition-colors hover:bg-muted/50 has-[[data-state=checked]]:border-success/50 has-[[data-state=checked]]:bg-success/5"
                      >
                        <Checkbox checked={checked[i]} onCheckedChange={() => toggleCheck(i)} disabled={!checkable && !checked[i]} className="mt-0.5" />
                        <span className="text-sm leading-relaxed flex-1">{item}</span>
                        <Button type="button" variant="ghost" size="icon" className={`shrink-0 h-8 w-8 ${!hasFiles ? "text-destructive/60" : "text-success"}`} asChild onClick={(e) => e.stopPropagation()}>
                          <label className="cursor-pointer">
                            <Paperclip className="h-4 w-4" />
                            <input type="file" multiple className="hidden" onChange={(e) => handleChecklistFileChange(i, e)} />
                          </label>
                        </Button>
                      </label>
                      {!isFileOnly && !locked && (
                        <div className="ml-7">
                          <Textarea
                            placeholder=""
                            value={checklistComments[i] || ""}
                            onChange={(e) => setChecklistComments((prev) => ({ ...prev, [i]: e.target.value }))}
                            rows={2}
                            className="text-sm"
                          />
                        </div>
                      )}
                      {!hasFiles && !hasComment && !locked && (
                        <p className="text-xs text-destructive/70 ml-7">
                          {isFileOnly ? "Прикрепите файл, чтобы отметить пункт" : "Прикрепите файл или заполните комментарий, чтобы отметить пункт"}
                        </p>
                      )}
                      {checklistFiles[i]?.length > 0 && (
                        <div className="flex flex-wrap gap-1 ml-7">
                          {checklistFiles[i].map((file, fi) => (
                            <div key={fi} className="flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-xs">
                              <span className="max-w-[120px] truncate">{file.name}</span>
                              <button type="button" onClick={() => removeChecklistFile(i, fi)} className="text-muted-foreground hover:text-foreground">
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}


          <div className="flex items-center justify-between">
            {orderType !== "small_order" && (
              <p className="text-sm text-muted-foreground">
                Отмечено: {checked.filter(Boolean).length} / {checklistItems.length}
              </p>
            )}
            {orderType === "small_order" && <span />}
            <Button type="submit" disabled={!canSubmit} size="lg">
              {submitting ? "Отправка..." : (
                <>
                  <Send className="mr-1 h-4 w-4" />
                  Отправить заказ
                </>
              )}
            </Button>
          </div>
        </form>
      </div>

      <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
        <DialogContent className="max-w-2xl p-2">
          {previewImage && (
            <img src={previewImage} alt="Просмотр образца" className="w-full h-auto rounded" />
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
