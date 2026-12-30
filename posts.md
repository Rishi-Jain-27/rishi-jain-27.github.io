---
layout: page
title: Posts
permalink: /posts/
main_nav: true
---

{% for category in site.categories %}
  <h2 id="{{ category[0] }}">{{ category[0] | capitalize }}</h2>
  <ul class="posts-list">
    {% for post in category[1] %}
      <li>
        <strong><a href="{{ post.url | relative_url }}">{{ post.title }}</a></strong>
        {% include project_links.html post=post %}
        <span class="post-date">- {{ post.date | date_to_long_string }}</span>
      </li>
    {% endfor %}
  </ul>
  {% unless forloop.last %}<hr>{% endunless %}
{% endfor %}
