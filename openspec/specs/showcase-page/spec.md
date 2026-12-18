# showcase-page Specification

## Purpose

Shows a person who might host a game night what Takahuone offers, and gets them from the page to a running server of their own.

## Requirements

### Requirement: Public page in Finnish
The showcase page SHALL be publicly available without signing in, and all its text SHALL be in Finnish. Its opening SHALL say what Takahuone is and offer a direct way to the hosting instructions.

#### Scenario: First visit
- **WHEN** a person opens the page's address
- **THEN** they see in Finnish what Takahuone is, and a link that takes them to the hosting instructions

### Requirement: Every game is presented
The page SHALL present Vielä yhdet, Örkkipokka and Kaamoskuume, each with its name, a short pitch, its number of players, at least one screenshot and one clip of real play.

#### Scenario: Browse the games
- **WHEN** a person scrolls through the page
- **THEN** they meet all three games, each with its pitch, player count, screenshot and clip

### Requirement: Clips stay out of the way
Clips SHALL be silent and loop. They SHALL NOT play by themselves for a person whose system asks for reduced motion. A person SHALL be able to pause and start each clip, and a still image SHALL stand in until it plays.

#### Scenario: Reduced motion
- **WHEN** a person whose system asks for reduced motion opens the page
- **THEN** each clip shows a still image and plays only when they start it

#### Scenario: Pause a clip
- **WHEN** a person pauses a playing clip
- **THEN** it stops and stays stopped until they start it again

### Requirement: Reasons to host
The page SHALL tell that friends join from a link without accounts or installation, that the games work on phones, that players can reconnect and matches survive a server restart, and that the source is open and takes new games.

#### Scenario: Look for what friends need
- **WHEN** a person reads the page to find out what their friends must install
- **THEN** it says that a link and a name are enough

### Requirement: Hosting from a published image
The page SHALL give a compose file and the command that starts Takahuone from a published image, without the source code, a build or a registry sign-in. It SHALL state what is needed beforehand, including an amd64 machine, and the address where the app answers.

#### Scenario: Follow the instructions
- **WHEN** a person with Docker on an amd64 machine follows the instructions in an empty folder
- **THEN** Takahuone answers on port 18890 and a table can be created in each of the three games

#### Scenario: Restart the server
- **WHEN** the host recreates the container with the same compose file
- **THEN** the stored data is still there

### Requirement: Terms and credits
The page SHALL state that hosting Takahuone with its current sounds is for noncommercial use only, credit sound effects by elevenlabs.io, name the source code's licence, say that artwork and audio are outside it, and link to the repository.

#### Scenario: Check the terms
- **WHEN** a person reads the hosting instructions and the footer
- **THEN** they find the noncommercial limit, the elevenlabs.io credit, the licence and the repository link

### Requirement: Portraits are game characters
The page SHALL present portraits only as characters of the games. It SHALL NOT say or hint that a character depicts a real person.

#### Scenario: See a portrait
- **WHEN** a person sees a character on the page or reads an image's text alternative
- **THEN** only the character's name or role in the game is given

### Requirement: Works on phones and with a keyboard
The page SHALL be readable without sideways scrolling from a width of 360 pixels upwards. Its links and controls SHALL work with a keyboard, and its images and clips SHALL have Finnish text alternatives.

#### Scenario: Open on a phone
- **WHEN** a person opens the page on a screen 360 pixels wide
- **THEN** all content fits the width, except that the compose file may scroll within its own box

### Requirement: No third-party requests
The page SHALL load its fonts, images, clips and styles only from its own address, and SHALL NOT set cookies or track visitors.

#### Scenario: Load the page
- **WHEN** a person opens the page and scrolls to its end
- **THEN** the browser has requested nothing from any other address
