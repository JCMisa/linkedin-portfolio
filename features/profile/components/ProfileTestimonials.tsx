import { AdminOnly } from "@/features/users/components/AdminOnly";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";
import { QuoteIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { getPersonalInfo } from "@/features/profile/queries";
import { PersonalInfoType } from "@/db/schema";
import { TestimonialsEditorDialog } from "@/features/profile/components/dialogs/admin-dialogs";

export const fallbackTestimonials = [
  {
    id: "1",
    name: "Creds",
    company: "@personal-portfolio1",
    comment:
      "Great achievement John carlo Misa! You have hit a great milestone! Keep aiming for the highest and reaching for the stars! We are here to applaud your extraordinary efforts and celebrate with you! 🥳🥳🥳",
    profileImg: "https://avatar.vercel.sh/jack",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "2",
    name: "GreatStack 🎓",
    company: "@netflix-clone1",
    comment: "Awesome job! John 👏 Loved it. Keep up the great work.",
    profileImg: "https://avatar.vercel.sh/jill",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "3",
    name: "Krishna",
    company: "@netflix-clone2",
    comment: "Like it 👏👏",
    profileImg: "https://avatar.vercel.sh/john",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "4",
    name: "Soumya",
    company: "@netflix-clone3",
    comment: "Nice work 👍",
    profileImg: "https://avatar.vercel.sh/jack",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "5",
    name: "GreatStack 🎓",
    company: "@dictionairy1",
    comment:
      "Congratulations on launching dictionAIry John Carlo Misa! Excited to see how dictionAIry evolves! 🚀",
    profileImg: "https://avatar.vercel.sh/jill",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "6",
    name: "Malavika",
    company: "@dictionairy2",
    comment:
      "Have you tried integrating different APIs into your projects, and what challenges did you face?",
    profileImg: "https://avatar.vercel.sh/john",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "7",
    name: "JavaScript Mastery",
    company: "@curatech1",
    comment: "Well done, John! Glad you enjoyed the tutorial! 🔥",
    profileImg: "https://avatar.vercel.sh/jack",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "8",
    name: "JavaScript Mastery",
    company: "@applceclone1",
    comment: "Amazing work! Well done, John - thanks for recommending us 🙌",
    profileImg: "https://avatar.vercel.sh/jill",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "9",
    name: "JavaScript Mastery",
    company: "@animated-portfolio1",
    comment: "Well done, John! 🔥",
    profileImg: "https://avatar.vercel.sh/john",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "10",
    name: "JavaScript Mastery",
    company: "@aora1",
    comment: "Well done! 🔥",
    profileImg: "https://avatar.vercel.sh/jack",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "11",
    name: "JavaScript Mastery",
    company: "@ignite1",
    comment: "Well done for completing this project! 🔥",
    profileImg: "https://avatar.vercel.sh/jill",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "12",
    name: "Jaffer",
    company: "@techtrail1",
    comment:
      "The concept of personalized learning powered by AI is truly revolutionary, especially with the ability to generate custom reviewers for students.",
    profileImg: "https://avatar.vercel.sh/john",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "13",
    name: "Jaffer",
    company: "@techtrail2",
    comment:
      "John Carlo Misa Great insights, ! The prompt engineering techniques you're using with the Gemini AI model are really solid for ensuring the content is both relevant and tailored.",
    profileImg: "https://avatar.vercel.sh/jack",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const ProfileTestimonials = async () => {
  const personalInfo: PersonalInfoType | null = await getPersonalInfo();

  if (!personalInfo) {
    return null;
  }

  const displayTestimonials =
    personalInfo.topVoices && personalInfo.topVoices.length > 0
      ? personalInfo.topVoices
      : fallbackTestimonials;

  const voices = [...displayTestimonials]
    .sort((a, b) => (parseInt(b.id) || 0) - (parseInt(a.id) || 0))
    .slice(0, 10);

  return (
    <div className="flex w-full flex-col overflow-hidden rounded-lg bg-card p-2.5 px-5 pb-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Top Voices</h2>
        <AdminOnly>
          <TestimonialsEditorDialog
            currentTestimonials={personalInfo.topVoices || []}
          />
        </AdminOnly>
      </div>

      {/* Drag (mouse) or swipe (touch) sideways; arrow keys when focused */}
      <Carousel
        opts={{ align: "start", dragFree: true }}
        aria-label="Top voices, drag sideways for more"
        // The fade sits on the fixed frame (not the moving track) to hint
        // there is more to drag in
        className="mt-4 w-full mask-[linear-gradient(to_right,black_85%,transparent)]"
      >
        <CarouselContent
          className={cn(
            "-ml-3 cursor-grab select-none active:cursor-grabbing [&_img]:pointer-events-none",
          )}
        >
          {voices.map((item) => (
            <CarouselItem
              key={item.id}
              className="basis-[85%] pl-3 sm:basis-75"
            >
              <figure className="flex h-full flex-col gap-3 rounded-lg border p-4">
                <QuoteIcon
                  aria-hidden
                  className="size-5 shrink-0 fill-primary/15 text-primary"
                />
                <blockquote
                  translate="no"
                  className="line-clamp-4 text-sm leading-relaxed"
                >
                  {item.comment}
                </blockquote>
                <figcaption className="mt-auto flex items-center gap-3 border-t pt-3">
                  <PersonAvatar name={item.name} src={item.profileImg} />
                  <div className="min-w-0">
                    <p
                      translate="no"
                      className="truncate text-sm font-semibold"
                    >
                      {item.name}
                    </p>
                    {item.company && (
                      <p className="truncate text-xs text-muted-foreground">
                        {item.company}
                      </p>
                    )}
                  </div>
                </figcaption>
              </figure>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </div>
  );
};

export default ProfileTestimonials;
