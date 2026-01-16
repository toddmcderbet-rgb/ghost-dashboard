import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getInternalLandingPageById, updateInternalLandingPage, getVideoUploadUrl } from "@/lib/api";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, Save, Eye, Loader2, CheckCircle2, Upload, Video, Trash2, RefreshCw } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface CopyConfig {
  page1Headline: string;
  page2Headline: string;
  disqualifyMessage: string;
  successMessage: string;
  mainHeadline: string;
  mainSubheadline: string;
  ctaText: string;
}

interface RevenueOption {
  value: string;
  label: string;
  qualifies: boolean;
}

interface PageConfig {
  revenueOptions: RevenueOption[];
  nicheChips: string[];
}

export default function LandingPageEditor() {
  const params = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  const { data: pageData, isLoading } = useQuery({
    queryKey: ["internalLandingPage", params.id],
    queryFn: () => getInternalLandingPageById(params.id!),
    enabled: !!params.id,
  });

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [status, setStatus] = useState("draft");
  const [heroVideoUrl, setHeroVideoUrl] = useState("");
  const [heroVideoFilePath, setHeroVideoFilePath] = useState("");
  const [heroPosterUrl, setHeroPosterUrl] = useState("");
  const [metaPixelId, setMetaPixelId] = useState("");
  const [trackingPixelUrl, setTrackingPixelUrl] = useState("");
  
  // Video upload state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [copy, setCopy] = useState<CopyConfig>({
    page1Headline: "See If You Qualify",
    page2Headline: "You Qualify! We'd love to help you get leads!",
    disqualifyMessage: "Not a fit just yet — but keep us in mind as you grow!",
    successMessage: "Submitted! Our team will be in touch with you via text shortly!",
    mainHeadline: "LOCK IN $95 Leads BEFORE",
    mainSubheadline: "Wed | Jan 21",
    ctaText: "EXPIRES SOON | SEE IF YOU QUALIFY"
  });
  const [config, setConfig] = useState<PageConfig>({
    revenueOptions: [
      { value: "1-15k", label: "$1K - $15K/mo", qualifies: false },
      { value: "15-50k", label: "$15K - $50K/mo", qualifies: true },
      { value: "50-100k", label: "$50K - $100K/mo", qualifies: true },
      { value: "100k+", label: "$100K+/mo", qualifies: true }
    ],
    nicheChips: ["Hardscaping", "Turf", "Pavers/Patios", "Landscape Lighting", "Sod", "Irrigation"]
  });

  useEffect(() => {
    if (pageData) {
      setName(pageData.name || "");
      setSlug(pageData.slug || "");
      setStatus(pageData.status || "draft");
      setHeroVideoUrl(pageData.heroVideoUrl || "");
      setHeroVideoFilePath(pageData.heroVideoFilePath || "");
      setHeroPosterUrl(pageData.heroPosterUrl || "");
      setMetaPixelId(pageData.metaPixelId || "");
      setTrackingPixelUrl(pageData.trackingPixelUrl || "");
      if (pageData.copyJson) {
        try {
          setCopy(JSON.parse(pageData.copyJson));
        } catch {}
      }
      if (pageData.configJson) {
        try {
          setConfig(JSON.parse(pageData.configJson));
        } catch {}
      }
    }
  }, [pageData]);

  // Video upload handler
  const handleVideoUpload = useCallback(async (file: File) => {
    const validTypes = ["video/mp4", "video/quicktime"];
    if (!validTypes.includes(file.type)) {
      toast({ title: "Invalid file type", description: "Only MP4 and MOV videos are allowed.", variant: "destructive" });
      return;
    }
    const maxSize = 200 * 1024 * 1024; // 200MB
    if (file.size > maxSize) {
      toast({ title: "File too large", description: "Maximum video size is 200MB.", variant: "destructive" });
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      // Get upload URL
      const { uploadURL, objectPath } = await getVideoUploadUrl(file.name, file.size, file.type);
      
      // Upload the file with progress
      const xhr = new XMLHttpRequest();
      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable) {
          setUploadProgress(Math.round((e.loaded / e.total) * 100));
        }
      });

      await new Promise<void>((resolve, reject) => {
        xhr.open("PUT", uploadURL);
        xhr.setRequestHeader("Content-Type", file.type);
        xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload failed"));
        xhr.onerror = () => reject(new Error("Upload failed"));
        xhr.send(file);
      });

      setHeroVideoFilePath(objectPath);
      toast({ title: "Video uploaded", description: "Your video has been uploaded successfully." });
    } catch (error: any) {
      toast({ title: "Upload failed", description: error.message || "Failed to upload video.", variant: "destructive" });
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleVideoUpload(file);
  }, [handleVideoUpload]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleVideoUpload(file);
    e.target.value = "";
  }, [handleVideoUpload]);

  const saveMutation = useMutation({
    mutationFn: () => updateInternalLandingPage(params.id!, {
      name,
      slug,
      status,
      heroVideoUrl: heroVideoUrl || null,
      heroVideoFilePath: heroVideoFilePath || null,
      heroPosterUrl: heroPosterUrl || null,
      metaPixelId: metaPixelId || null,
      trackingPixelUrl: trackingPixelUrl || null,
      copyJson: JSON.stringify(copy),
      configJson: JSON.stringify(config),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internalLandingPage", params.id] });
      queryClient.invalidateQueries({ queryKey: ["internalLandingPages"] });
      toast({ title: "Saved", description: "Landing page updated successfully." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to save.", variant: "destructive" });
    },
  });

  const updateCopy = (key: keyof CopyConfig, value: string) => {
    setCopy(prev => ({ ...prev, [key]: value }));
  };

  const updateRevenueOption = (index: number, field: keyof RevenueOption, value: any) => {
    setConfig(prev => {
      const newOptions = [...prev.revenueOptions];
      newOptions[index] = { ...newOptions[index], [field]: value };
      return { ...prev, revenueOptions: newOptions };
    });
  };

  const addRevenueOption = () => {
    setConfig(prev => ({
      ...prev,
      revenueOptions: [...prev.revenueOptions, { value: "", label: "", qualifies: true }]
    }));
  };

  const removeRevenueOption = (index: number) => {
    setConfig(prev => ({
      ...prev,
      revenueOptions: prev.revenueOptions.filter((_, i) => i !== index)
    }));
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </DashboardLayout>
    );
  }

  if (!pageData) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <h2 className="text-xl font-bold mb-2">Landing Page Not Found</h2>
          <Button onClick={() => navigate("/dashboard/create")} variant="outline">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Create
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => navigate("/dashboard/create")}>
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Edit Landing Page</h2>
              <p className="text-muted-foreground">{pageData.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a href={`/takeoff/${slug}`} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" size="sm">
                <Eye className="w-4 h-4 mr-2" /> Preview
              </Button>
            </a>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
              Save Changes
            </Button>
          </div>
        </div>

        <Tabs defaultValue="general" className="space-y-4">
          <TabsList>
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="copy">Copy & Text</TabsTrigger>
            <TabsTrigger value="questionnaire">Questionnaire</TabsTrigger>
            <TabsTrigger value="tracking">Tracking</TabsTrigger>
          </TabsList>

          <TabsContent value="general">
            <Card>
              <CardHeader>
                <CardTitle>General Settings</CardTitle>
                <CardDescription>Basic landing page configuration</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Page Name</Label>
                    <Input id="name" value={name} onChange={(e) => setName(e.target.value)} data-testid="input-editor-name" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="slug">URL Slug</Label>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground text-sm">/takeoff/</span>
                      <Input id="slug" value={slug} onChange={(e) => setSlug(e.target.value)} data-testid="input-editor-slug" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <Label>Status</Label>
                  <div className="flex items-center gap-2">
                    <Switch checked={status === "live"} onCheckedChange={(checked) => setStatus(checked ? "live" : "draft")} />
                    <span className={status === "live" ? "text-green-500" : "text-yellow-500"}>
                      {status === "live" ? <><CheckCircle2 className="w-4 h-4 inline mr-1" /> Live</> : "Draft"}
                    </span>
                  </div>
                </div>

                <div className="space-y-4 p-4 border rounded-lg">
                  <div className="flex items-center gap-2">
                    <Video className="w-5 h-5" />
                    <Label className="text-base font-semibold">VSL Video</Label>
                  </div>
                  
                  {/* Uploaded video preview */}
                  {heroVideoFilePath && (
                    <div className="space-y-3">
                      <div className="relative rounded-lg overflow-hidden bg-black aspect-video">
                        <video
                          src={`/objects/${heroVideoFilePath.replace(/^\/objects\//, "")}`}
                          controls
                          className="w-full h-full object-contain"
                          playsInline
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => videoInputRef.current?.click()}
                          disabled={isUploading}
                        >
                          <RefreshCw className="w-4 h-4 mr-2" /> Replace Video
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setHeroVideoFilePath("")}
                          disabled={isUploading}
                        >
                          <Trash2 className="w-4 h-4 mr-2" /> Remove Video
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Upload area */}
                  {!heroVideoFilePath && (
                    <div
                      className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                        isDragOver ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-muted-foreground/50"
                      }`}
                      onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                      onDragLeave={() => setIsDragOver(false)}
                      onDrop={handleDrop}
                    >
                      {isUploading ? (
                        <div className="space-y-3">
                          <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground" />
                          <p className="text-sm text-muted-foreground">Uploading... {uploadProgress}%</p>
                          <Progress value={uploadProgress} className="w-48 mx-auto" />
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <Upload className="w-8 h-8 mx-auto text-muted-foreground" />
                          <div>
                            <p className="font-medium">Drag & drop your video here</p>
                            <p className="text-sm text-muted-foreground">or click to browse (MP4/MOV, max 200MB)</p>
                          </div>
                          <Button variant="outline" size="sm" onClick={() => videoInputRef.current?.click()}>
                            Choose File
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                  
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/mp4,video/quicktime"
                    className="hidden"
                    onChange={handleFileSelect}
                  />

                  {/* Fallback URL field */}
                  <div className="space-y-2 pt-2 border-t">
                    <Label htmlFor="heroVideoUrl" className="text-sm">Fallback Video URL (optional)</Label>
                    <Input 
                      id="heroVideoUrl" 
                      placeholder="https://..." 
                      value={heroVideoUrl} 
                      onChange={(e) => setHeroVideoUrl(e.target.value)} 
                      data-testid="input-hero-video"
                      className="text-sm"
                    />
                    <p className="text-xs text-muted-foreground">Used if no uploaded video exists. Uploaded video takes priority.</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="heroPosterUrl">Video Poster URL</Label>
                  <Input id="heroPosterUrl" placeholder="https://..." value={heroPosterUrl} onChange={(e) => setHeroPosterUrl(e.target.value)} data-testid="input-hero-poster" />
                  <p className="text-xs text-muted-foreground">Image to show before video plays (optimized WebP/AVIF recommended)</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="copy">
            <Card>
              <CardHeader>
                <CardTitle>Copy & Messaging</CardTitle>
                <CardDescription>Customize all text on the landing page</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Main Headline</Label>
                    <Input value={copy.mainHeadline} onChange={(e) => updateCopy("mainHeadline", e.target.value)} data-testid="input-main-headline" />
                  </div>
                  <div className="space-y-2">
                    <Label>Main Subheadline</Label>
                    <Input value={copy.mainSubheadline} onChange={(e) => updateCopy("mainSubheadline", e.target.value)} data-testid="input-main-subheadline" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>CTA Button Text</Label>
                  <Input value={copy.ctaText} onChange={(e) => updateCopy("ctaText", e.target.value)} data-testid="input-cta-text" />
                </div>

                <div className="space-y-2">
                  <Label>Page 1 Headline (Questionnaire)</Label>
                  <Input value={copy.page1Headline} onChange={(e) => updateCopy("page1Headline", e.target.value)} />
                </div>

                <div className="space-y-2">
                  <Label>Page 2 Headline (Qualified)</Label>
                  <Input value={copy.page2Headline} onChange={(e) => updateCopy("page2Headline", e.target.value)} />
                </div>

                <div className="space-y-2">
                  <Label>Disqualification Message</Label>
                  <Textarea value={copy.disqualifyMessage} onChange={(e) => updateCopy("disqualifyMessage", e.target.value)} />
                </div>

                <div className="space-y-2">
                  <Label>Success Message</Label>
                  <Textarea value={copy.successMessage} onChange={(e) => updateCopy("successMessage", e.target.value)} />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="questionnaire">
            <Card>
              <CardHeader>
                <CardTitle>Questionnaire Configuration</CardTitle>
                <CardDescription>Configure revenue options and niche chips</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-semibold">Revenue Options</Label>
                    <Button variant="outline" size="sm" onClick={addRevenueOption}>Add Option</Button>
                  </div>
                  {config.revenueOptions.map((option, index) => (
                    <div key={index} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                      <Input 
                        placeholder="Value (e.g., 15-50k)" 
                        value={option.value} 
                        onChange={(e) => updateRevenueOption(index, "value", e.target.value)}
                        className="w-32"
                      />
                      <Input 
                        placeholder="Label (e.g., $15K - $50K/mo)" 
                        value={option.label} 
                        onChange={(e) => updateRevenueOption(index, "label", e.target.value)}
                        className="flex-1"
                      />
                      <div className="flex items-center gap-2">
                        <Switch 
                          checked={option.qualifies} 
                          onCheckedChange={(checked) => updateRevenueOption(index, "qualifies", checked)}
                        />
                        <span className={`text-xs ${option.qualifies ? "text-green-500" : "text-red-500"}`}>
                          {option.qualifies ? "Qualifies" : "Disqualifies"}
                        </span>
                      </div>
                      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => removeRevenueOption(index)}>×</Button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <Label className="text-base font-semibold">Niche Chips</Label>
                  <p className="text-sm text-muted-foreground">Comma-separated list of niche options</p>
                  <Textarea
                    value={config.nicheChips.join(", ")}
                    onChange={(e) => setConfig(prev => ({
                      ...prev,
                      nicheChips: e.target.value.split(",").map(s => s.trim()).filter(Boolean)
                    }))}
                    placeholder="Hardscaping, Turf, Pavers/Patios..."
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="tracking">
            <Card>
              <CardHeader>
                <CardTitle>Tracking & Analytics</CardTitle>
                <CardDescription>Configure tracking pixels and beacons</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="metaPixelId">Meta Pixel ID</Label>
                  <Input id="metaPixelId" placeholder="1234567890" value={metaPixelId} onChange={(e) => setMetaPixelId(e.target.value)} data-testid="input-meta-pixel" />
                  <p className="text-xs text-muted-foreground">Facebook/Meta Pixel ID for conversion tracking</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="trackingPixelUrl">Tracking Beacon URL</Label>
                  <Input id="trackingPixelUrl" placeholder="https://your-tracking-endpoint.com/beacon" value={trackingPixelUrl} onChange={(e) => setTrackingPixelUrl(e.target.value)} data-testid="input-tracking-beacon" />
                  <p className="text-xs text-muted-foreground">URL to fire when a qualified lead submits (adds submission_id, page_slug, qualified params)</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}