/* ==========================================================================
   Blog posts, shown as a gallery on blog.html (rendered by blog.js).
   Newest first. To add a post, copy one { ... } block and fill it in.

   Fields:
     title        post heading
     description  your text (array = several paragraphs)
     media        ONE of these (the type is detected automatically):
                    image:    "assets/images/photo.jpg"
                    video:    "assets/videos/clip.mp4"
                    YouTube:  "https://www.youtube.com/watch?v=XXXXXXXXXXX"
     alt          what the image/video shows (for screen readers)
     date         optional, e.g. "November 2026"
   ========================================================================== */

const BLOG_POSTS = [
  {
    title: "EAPP",
    description: "Group_A8",
    media: "assets/images/eapp2.jpeg",
    alt: "[What the image shows]",
    date: "May 2026",
  },
  
  {
    title: "Leyli and Macnun Opera",
    description: "Music class project",
    media: "assets/images/leyli.jpeg",
    alt: "[What the image shows]",
    date: "November 2026",
  },
  /* Video file example: put the video in assets/videos/ (keep it under ~50 MB;
     GitHub refuses files over 100 MB. For long videos, use YouTube instead.)
  {
    title: "[Post title]",
    description: "[Your description]",
    media: "assets/videos/my-video.mp4",
    alt: "[What the video shows]",
    date: "[Date]",
  },
  */

  /* YouTube example: paste the normal link from the browser's address bar.
  {
    title: "[Post title]",
    description: "[Your description]",
    media: "https://www.youtube.com/watch?v=XXXXXXXXXXX",
    alt: "[What the video shows]",
    date: "[Date]",
  },
  */
];
